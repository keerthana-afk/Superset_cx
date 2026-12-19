import { coerceValue, CoerceOptions, CoerceStats } from "../connectors/sql-common";
import { ColumnInfo, MappingRule } from "../types";
import { createRowMapper, MappingPlan, proposedTargetColumns, resolveColumn } from "./mapping";
import { castValue } from "./transforms";

const integerBounds: Record<string, [bigint, bigint]> = {
  tinyint: [BigInt(0), BigInt(255)],
  smallint: [BigInt(-32768), BigInt(32767)],
  int: [BigInt(-2147483648), BigInt(2147483647)],
  bigint: [BigInt("-9223372036854775808"), BigInt("9223372036854775807")],
};

const types = (column: ColumnInfo, dataType: string, kind: ColumnInfo["kind"], size: number | null = null): ColumnInfo =>
  ({ name: column.name, dataType, kind, size, nullable: true });

export function proposedMssqlColumns(rules: MappingRule[], source: ColumnInfo[]): ColumnInfo[] {
  return proposedTargetColumns(rules, source).map((column, index) => {
    if (column.dataType === "uuid") return types(column, "uniqueidentifier", "text");
    switch (column.kind) {
      case "integer": return types(column, column.dataType === "smallint" ? "smallint" : "int", "integer");
      case "bigint": return types(column, "bigint", "bigint");
      case "decimal": {
        const rule = rules[index];
        const original = rule?.type === "decimal" && !rule.transforms?.length
          ? source.find((input) => input.name === rule.source && input.kind === "decimal") : undefined;
        const precision = column.precision ?? original?.precision;
        const scale = column.scale ?? original?.scale ?? 0;
        if (precision && precision <= 38 && scale >= 0 && scale <= precision) {
          return { ...types(column, "decimal", "decimal"), precision, scale };
        }
        // PostgreSQL numeric can exceed any SQL Server decimal. Use Unicode text
        // for unconstrained or unsupported source precision to keep exact values.
        return types(column, "nvarchar", "text", -1);
      }
      case "float": return types(column, "float", "float");
      case "boolean": return types(column, "bit", "boolean");
      case "datetime": return /timestamptz|with time zone/.test(column.dataType)
        ? { ...types(column, "datetimeoffset", "datetime"), scale: 3 }
        : { ...types(column, "datetime2", "datetime"), scale: 3 };
      case "date": return types(column, "date", "date");
      case "time": return /with time zone/.test(column.dataType)
        ? types(column, "nvarchar", "text", -1)
        : { ...types(column, "time", "time"), scale: 7 };
      case "binary": return types(column, "varbinary", "binary", -1);
      default: return types(column, "nvarchar", "text", column.size && column.size > 0 && column.size <= 4000 ? column.size : -1);
    }
  });
}

export function checkPostgresMssqlPlan(
  plan: MappingPlan, source: ColumnInfo[], target: ColumnInfo[], mappings: unknown,
  strategy: string, config: Record<string, any>,
) {
  const { errors, warnings, columns } = plan;
  if (!columns.length) errors.push("Map at least one writable SQL Server column");
  if (Array.isArray(mappings) && mappings.some((rule) => rule && rule.enabled !== false && !String(rule.target ?? "").trim())) {
    errors.push("Choose a target for every enabled mapping");
  }
  if (new Set(source.map((column) => column.name)).size !== source.length) {
    errors.push("The PostgreSQL query returns duplicate column names. Give each selected column a unique alias");
  }
  const mapped = new Set(columns.map(({ target }) => target.name));
  for (const column of target) {
    if (column.nullable === false && !column.identity && !column.generated && !column.hasDefault && !mapped.has(column.name)) {
      errors.push(`Required SQL Server column '${column.name}' has no mapping or default`);
    }
  }
  for (const { target, rule } of columns) {
    const input = source.find((column) => column.name === rule.source);
    if (!input) continue;
    const pair = `${input.name} → ${target.name}`;
    if (input.nullable === true && target.nullable === false) warnings.push(`${pair}: the source allows NULL and the target requires a value`);
    if (rule.type || rule.transforms?.length) continue;
    if (input.kind !== target.kind) warnings.push(`${pair}: ${input.dataType} will be converted to ${target.dataType}`);
    const sourceBounds = integerBounds[input.dataType === "integer" ? "int" : input.dataType];
    const targetBounds = integerBounds[target.dataType];
    if (sourceBounds && targetBounds && (sourceBounds[0] < targetBounds[0] || sourceBounds[1] > targetBounds[1])) {
      warnings.push(`${pair}: the SQL Server integer range is narrower`);
    }
    if (["varchar", "char", "text"].includes(target.dataType) && input.kind === "text") {
      warnings.push(`${pair}: check that the target collation supports all source characters`);
    }
    if (target.kind === "text" && target.size && target.size > 0 && input.kind === "text" && (!input.size || input.size < 0 || input.size > target.size)) {
      warnings.push(`${pair}: SQL Server allows at most ${target.size} characters`);
    }
    if (input.kind === "decimal" && target.kind === "decimal" && (!input.precision || !target.precision ||
      (input.scale ?? 0) > (target.scale ?? 0) || input.precision - (input.scale ?? 0) > target.precision - (target.scale ?? 0))) {
      warnings.push(`${pair}: some PostgreSQL numbers may exceed the target precision or scale`);
    }
    if (input.kind === "datetime" && target.kind === "datetime" && (input.scale ?? 6) > Math.min(target.scale ?? 3, 3)) {
      warnings.push(`${pair}: timestamps pass through millisecond precision`);
    }
    if (/timestamptz|timestamp with time zone/.test(input.dataType) && target.kind === "datetime" && target.dataType !== "datetimeoffset") {
      warnings.push(`${pair}: the target does not store a time zone offset`);
    }
  }
  if (strategy === "upsert") {
    const keys = Array.isArray(config.keyColumns) ? config.keyColumns : String(config.keyColumns || "").split(",");
    const names = keys.map((key: string) => key.trim()).filter(Boolean);
    if (!names.length) errors.push("Upsert needs at least one mapped key column");
    for (const name of names) {
      const key = resolveColumn(columns.map(({ target }) => target), name, errors, "Key");
      if (!key) errors.push(`Upsert key '${name}' needs a mapping`);
      const entry = columns.find(({ target }) => target.name === key?.name);
      if (entry) entry.target = { ...entry.target, nullable: false };
    }
  }
  if (["current_day_replace", "previous_day_replace", "catch_up"].includes(strategy)) {
    const date = resolveColumn(target, String(config.dateColumn || ""), errors, "Target date");
    if (!date || !mapped.has(date.name) || !["date", "datetime", "text"].includes(date.kind)) {
      errors.push("The replacement window needs a mapped SQL Server date, datetime, or text column");
    }
  }
  if (strategy === "incremental" && !resolveColumn(source, String(config.incrementalColumn || ""), errors, "Watermark")) {
    errors.push("Choose a source column for the incremental watermark");
  }
}

function decimalText(value: unknown): string | null {
  if (typeof value !== "string" && typeof value !== "number" && typeof value !== "bigint") return null;
  const match = /^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d+))?$/.exec(String(value).trim());
  if (!match) return null;
  const [, sign, whole = "", fraction, leadingFraction, exponent] = match;
  const power = Number(exponent ?? 0);
  if (Math.abs(power) > 1000) return null;
  const digits = whole + (fraction ?? leadingFraction ?? "");
  const point = whole.length + power;
  const integer = (point <= 0 ? "" : digits.slice(0, point).padEnd(point, "0")).replace(/^0+/, "");
  const decimals = (point < 0 ? "0".repeat(-point) + digits : digits.slice(point)).replace(/0+$/, "");
  return (sign === "-" && (integer || decimals) ? "-" : "") + (integer || "0") + (decimals ? "." + decimals : "");
}

export function comparePostgresNumbers(a: unknown, b: unknown): number | null {
  const left = decimalText(a);
  const right = decimalText(b);
  if (left === null || right === null) return null;
  const [leftInteger, leftDigits = ""] = left.split(".");
  const [rightInteger, rightDigits = ""] = right.split(".");
  const scale = Math.max(leftDigits.length, rightDigits.length);
  const x = BigInt(leftInteger + leftDigits.padEnd(scale, "0"));
  const y = BigInt(rightInteger + rightDigits.padEnd(scale, "0"));
  return x === y ? 0 : x < y ? -1 : 1;
}

export const createPostgresMssqlRowMapper = (plan: MappingPlan, options: CoerceOptions, now: Date) =>
  createRowMapper(plan, options, now, coercePostgresMssql, (value, type) => {
    if (value == null) return null;
    const result = type === "decimal" ? decimalText(value) : castValue(value, type);
    if (result == null) throw new Error(`Could not cast a mapped value to ${type}`);
    return result;
  });

function coercePostgresMssql(value: unknown, column: ColumnInfo, options: CoerceOptions, stats: CoerceStats): any {
  const fail = (reason: string): never => { throw new Error(`SQL Server column '${column.name}' ${reason}`); };
  if (value == null) {
    const mapped = coerceValue(value, column, options, stats);
    if (mapped == null && column.nullable === false) fail("requires a value");
    return mapped;
  }
  if (column.kind === "integer" || column.kind === "bigint" || column.kind === "decimal") {
    const exact = decimalText(value) ?? fail("requires a finite number");
    const [integer, fraction = ""] = exact.replace(/^-/, "").split(".");
    if (column.kind === "decimal") {
      const scale = column.scale ?? 0;
      if ((integer === "0" ? 0 : integer.length) > (column.precision ?? 38) - scale || fraction.length > scale) {
        fail(`cannot fit the value in ${column.dataType}(${column.precision ?? 38}, ${scale}) without losing digits`);
      }
      return exact;
    }
    if (fraction) fail("requires a whole number");
    const [min, max] = integerBounds[column.dataType] ?? integerBounds.int;
    if (BigInt(exact) < min || BigInt(exact) > max) fail(`is outside the ${column.dataType} range`);
    return column.kind === "bigint" ? exact : Number(exact);
  }
  if (column.kind === "binary" && (!Buffer.isBuffer(value) || (column.size && column.size > 0 && value.length > column.size))) {
    fail("requires binary data that fits the target length");
  }
  if (column.kind === "boolean" && !/^(?:true|false|[01]|yes|no|[yn])$/i.test(String(value).trim())) {
    fail("requires a boolean or 0/1");
  }
  if (column.dataType === "uniqueidentifier" && !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(String(value))) {
    fail("requires a UUID");
  }
  if (column.kind === "time") {
    const match = /^(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.(\d{1,7}))?$/.exec(String(value));
    if (!match || (match[1]?.replace(/0+$/, "").length ?? 0) > (column.scale ?? 7)) fail("requires a time of day that fits the target scale");
  }
  const mapped = coerceValue(value, column, options, stats);
  if (mapped == null) fail(`could not convert the value to ${column.dataType}`);
  if (column.kind === "text" && column.size && column.size > 0 && mapped.length > column.size) {
    fail(`exceeds the target length of ${column.size}`);
  }
  return mapped;
}
