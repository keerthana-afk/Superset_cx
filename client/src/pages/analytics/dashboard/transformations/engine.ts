// Pure, framework-agnostic implementation of the "Data Transformations" pipeline.
// Every step is a pure function over { rows, columns } so it can be unit tested
// and reused from the admin preview, SharedChartRenderer, and (a copy of this
// file kept in sync, since it's a separate package/build) the runtime viewer.
//
// IMPORTANT: this pipeline runs AFTER the existing per-row "Calculations"
// feature (binary/count/countColumnOnly/topBottomN in TransformationRule) so
// it never changes behavior for views saved before this feature existed -
// an empty/undefined pipeline is always a strict no-op.

import type {
  ConcatenateFieldsStep,
  ConfigFromResultsStep,
  ConvertFieldTypeStep,
  DataBucketName,
  FilterByValueStep,
  FilterFieldsByNameStep,
  FilterOperator,
  FormatStringStep,
  FormatTimeStep,
  GroupByStep,
  JoinByFieldStep,
  JoinByLabelsStep,
  LimitStep,
  MergeStep,
  OrganizeFieldsStep,
  ReduceCalc,
  ReduceStep,
  RenameByRegexStep,
  RowsToFieldsStep,
  SeriesToRowsStep,
  SortByStep,
  TransformationStep,
  TransposeStep,
} from './types';

export type TableRow = Record<string, any>;
export type TableData = { rows: TableRow[]; columns: string[] };
export type BucketMap = Partial<Record<DataBucketName, TableRow[]>>;

const GROUP_LABEL_FIELDS = ['agentgroup', 'skillgroup', 'vdngroup', 'campaignname'];

export function deriveColumns(rows: TableRow[]): string[] {
  const seen = new Set<string>();
  const columns: string[] = [];
  rows.forEach((row) => {
    Object.keys(row || {}).forEach((k) => {
      if (!seen.has(k)) {
        seen.add(k);
        columns.push(k);
      }
    });
  });
  return columns;
}

function toNumber(v: any): number {
  const n = Number(v);
  return isNaN(n) ? 0 : n;
}

function matchesCondition(row: TableRow, field: string, operator: FilterOperator, value: string): boolean {
  const rawVal = row[field];
  const strVal = String(rawVal ?? '').toLowerCase();
  const target = String(value ?? '').toLowerCase();
  switch (operator) {
    case '==':
      return strVal === target;
    case '!=':
      return strVal !== target;
    case '>':
      return toNumber(rawVal) > toNumber(value);
    case '<':
      return toNumber(rawVal) < toNumber(value);
    case '>=':
      return toNumber(rawVal) >= toNumber(value);
    case '<=':
      return toNumber(rawVal) <= toNumber(value);
    case 'contains':
      return strVal.includes(target);
    case 'notContains':
      return !strVal.includes(target);
    default:
      return false;
  }
}

export function computeReduce(values: number[], calc: ReduceCalc): number {
  if (values.length === 0) return 0;
  switch (calc) {
    case 'sum':
      return values.reduce((a, b) => a + b, 0);
    case 'mean':
      return values.reduce((a, b) => a + b, 0) / values.length;
    case 'min':
      return Math.min(...values);
    case 'max':
      return Math.max(...values);
    case 'count':
      return values.length;
    case 'first':
      return values[0];
    case 'last':
      return values[values.length - 1];
    case 'range':
      return Math.max(...values) - Math.min(...values);
    case 'diff':
      return values[values.length - 1] - values[0];
    case 'stdDev': {
      const mean = values.reduce((a, b) => a + b, 0) / values.length;
      const variance = values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length;
      return Math.sqrt(variance);
    }
    default:
      return 0;
  }
}

function roundResult(n: number): number {
  return Number.isInteger(n) ? n : Number(n.toFixed(2));
}

// ---- Row & field operation steps -----------------------------------------

function stepReduce(data: TableData, step: ReduceStep): TableData {
  if (!step.fields || step.fields.length === 0) return data;
  const outRow: TableRow = {};
  step.fields.forEach((field) => {
    const values = data.rows.map((r) => toNumber(r[field]));
    outRow[step.alias && step.fields.length === 1 ? step.alias : field] = roundResult(
      computeReduce(values, step.calc),
    );
  });
  const columns = Object.keys(outRow);
  return { rows: [outRow], columns };
}

function stepFilterByValue(data: TableData, step: FilterByValueStep): TableData {
  if (!step.conditions || step.conditions.length === 0) return data;
  const rows = data.rows.filter((row) => {
    const results = step.conditions.map((c) => matchesCondition(row, c.field, c.operator, c.value));
    const matched = step.matchAll ? results.every(Boolean) : results.some(Boolean);
    return step.mode === 'include' ? matched : !matched;
  });
  return { rows, columns: data.columns };
}

function stepFilterFieldsByName(data: TableData, step: FilterFieldsByNameStep): TableData {
  const isMatch = (col: string): boolean => {
    if (step.useRegex && step.pattern) {
      try {
        return new RegExp(step.pattern).test(col);
      } catch {
        return false;
      }
    }
    return (step.fields || []).includes(col);
  };
  const keep = data.columns.filter((col) => (step.mode === 'include' ? isMatch(col) : !isMatch(col)));
  const rows = data.rows.map((row) => {
    const newRow: TableRow = {};
    keep.forEach((c) => (newRow[c] = row[c]));
    return newRow;
  });
  return { rows, columns: keep };
}

function stepOrganizeFields(data: TableData, step: OrganizeFieldsStep): TableData {
  const hidden = new Set(step.hidden || []);
  const ordered = [
    ...(step.order || []).filter((c) => data.columns.includes(c) && !hidden.has(c)),
    ...data.columns.filter((c) => !(step.order || []).includes(c) && !hidden.has(c)),
  ];
  const renames = step.renames || {};
  const finalColumns = ordered.map((c) => renames[c] || c);
  const rows = data.rows.map((row) => {
    const newRow: TableRow = {};
    ordered.forEach((c) => (newRow[renames[c] || c] = row[c]));
    return newRow;
  });
  return { rows, columns: finalColumns };
}

function stepRenameByRegex(data: TableData, step: RenameByRegexStep): TableData {
  if (!step.pattern) return data;
  let regex: RegExp;
  try {
    regex = new RegExp(step.pattern, 'g');
  } catch {
    return data;
  }
  const rename = (name: string) => name.replace(regex, step.replacement ?? '');
  const columns = data.columns.map((c) => (step.applyToAllFields || c === step.field ? rename(c) : c));
  const rows = data.rows.map((row) => {
    const newRow: TableRow = {};
    data.columns.forEach((c, i) => {
      newRow[columns[i]] = row[c];
    });
    return newRow;
  });
  return { rows, columns };
}

function stepSortBy(data: TableData, step: SortByStep): TableData {
  if (!step.field) return data;
  const rows = [...data.rows].sort((a, b) => {
    const av = a[step.field];
    const bv = b[step.field];
    const an = Number(av);
    const bn = Number(bv);
    let cmp: number;
    if (!isNaN(an) && !isNaN(bn) && av !== '' && bv !== '') {
      cmp = an - bn;
    } else {
      cmp = String(av ?? '').localeCompare(String(bv ?? ''));
    }
    return step.desc ? -cmp : cmp;
  });
  return { rows, columns: data.columns };
}

function stepGroupBy(data: TableData, step: GroupByStep): TableData {
  if (!step.groupFields || step.groupFields.length === 0) return data;
  const groups = new Map<string, TableRow[]>();
  data.rows.forEach((row) => {
    const key = step.groupFields.map((f) => String(row[f] ?? '')).join('');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(row);
  });
  const rows: TableRow[] = [];
  groups.forEach((groupRows) => {
    const outRow: TableRow = {};
    step.groupFields.forEach((f) => (outRow[f] = groupRows[0][f]));
    (step.calculations || []).forEach((calc) => {
      const values = groupRows.map((r) => toNumber(r[calc.field]));
      const colName = calc.alias || `${calc.calc} of ${calc.field}`;
      outRow[colName] = roundResult(computeReduce(values, calc.calc));
    });
    rows.push(outRow);
  });
  const columns = deriveColumns(rows);
  return { rows, columns };
}

function stepLimit(data: TableData, step: LimitStep): TableData {
  const n = step.count || 0;
  if (n === 0) return data;
  const rows = n > 0 ? data.rows.slice(0, n) : data.rows.slice(Math.max(data.rows.length + n, 0));
  return { rows, columns: data.columns };
}

function applyStringFormat(val: string, step: FormatStringStep): string {
  switch (step.format) {
    case 'upper':
      return val.toUpperCase();
    case 'lower':
      return val.toLowerCase();
    case 'trim':
      return val.trim();
    case 'title':
      return val.replace(/\w\S*/g, (t) => t[0].toUpperCase() + t.slice(1).toLowerCase());
    case 'camel':
      return val
        .replace(/[_\-\s]+(.)?/g, (_m, c) => (c ? c.toUpperCase() : ''))
        .replace(/^(.)/, (m) => m.toLowerCase());
    case 'snake':
      return val
        .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
        .replace(/[\s\-]+/g, '_')
        .toLowerCase();
    case 'kebab':
      return val
        .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
        .replace(/[\s_]+/g, '-')
        .toLowerCase();
    case 'substring':
      return val.substring(step.substringStart ?? 0, step.substringEnd);
    default:
      return val;
  }
}

function stepFormatString(data: TableData, step: FormatStringStep): TableData {
  if (!step.field) return data;
  const rows = data.rows.map((row) => ({
    ...row,
    [step.field]: applyStringFormat(String(row[step.field] ?? ''), step),
  }));
  return { rows, columns: data.columns };
}

function formatDate(d: Date, format: string): string {
  const pad = (n: number, len = 2) => String(n).padStart(len, '0');
  return format
    .replace(/YYYY/g, String(d.getFullYear()))
    .replace(/MM/g, pad(d.getMonth() + 1))
    .replace(/DD/g, pad(d.getDate()))
    .replace(/HH/g, pad(d.getHours()))
    .replace(/mm/g, pad(d.getMinutes()))
    .replace(/ss/g, pad(d.getSeconds()));
}

function stepFormatTime(data: TableData, step: FormatTimeStep): TableData {
  if (!step.field || !step.format) return data;
  const rows = data.rows.map((row) => {
    const raw = row[step.field];
    const d = raw instanceof Date ? raw : new Date(raw);
    if (isNaN(d.getTime())) return row;
    return { ...row, [step.field]: formatDate(d, step.format) };
  });
  return { rows, columns: data.columns };
}

function stepConvertFieldType(data: TableData, step: ConvertFieldTypeStep): TableData {
  if (!step.field) return data;
  const rows = data.rows.map((row) => {
    const raw = row[step.field];
    let converted: any = raw;
    switch (step.targetType) {
      case 'number':
        converted = toNumber(raw);
        break;
      case 'string':
        converted = String(raw ?? '');
        break;
      case 'boolean':
        converted = raw === true || raw === 'true' || toNumber(raw) === 1;
        break;
      case 'time': {
        const d = new Date(raw);
        converted = isNaN(d.getTime()) ? raw : d.toISOString();
        break;
      }
    }
    return { ...row, [step.field]: converted };
  });
  return { rows, columns: data.columns };
}

function stepRowsToFields(data: TableData, step: RowsToFieldsStep): TableData {
  if (!step.keyField || !step.valueField) return data;
  const outRow: TableRow = {};
  data.rows.forEach((row) => {
    const key = String(row[step.keyField] ?? '');
    if (key) outRow[key] = row[step.valueField];
  });
  return { rows: [outRow], columns: Object.keys(outRow) };
}

function stepTranspose(data: TableData): TableData {
  if (data.columns.length === 0) return data;
  const labelField = data.columns[0];
  const valueFields = data.columns.slice(1);
  const newColumns = ['Field', ...data.rows.map((r, i) => String(r[labelField] ?? `Row ${i + 1}`))];
  const rows = valueFields.map((field) => {
    const outRow: TableRow = { Field: field };
    data.rows.forEach((r, i) => {
      outRow[newColumns[i + 1]] = r[field];
    });
    return outRow;
  });
  return { rows, columns: newColumns };
}

// ---- Combine-data-source steps --------------------------------------------

function getBucketRows(buckets: BucketMap, name: DataBucketName): TableRow[] {
  return buckets?.[name] || [];
}

function rowLabel(row: TableRow): string {
  for (const f of GROUP_LABEL_FIELDS) {
    if (row[f]) return String(row[f]);
  }
  return '';
}

function stepConcatenateFields(data: TableData, step: ConcatenateFieldsStep, buckets: BucketMap): TableData {
  const extraRows = (step.secondaryBuckets || []).flatMap((b) => getBucketRows(buckets, b));
  const rows = [...data.rows, ...extraRows];
  return { rows, columns: deriveColumns(rows) };
}

function stepJoinByField(data: TableData, step: JoinByFieldStep, buckets: BucketMap): TableData {
  if (!step.joinField) return data;
  const secondary = getBucketRows(buckets, step.secondaryBucket);
  const secondaryKey = step.secondaryJoinField || step.joinField;
  const secondaryByKey = new Map<string, TableRow>();
  secondary.forEach((r) => secondaryByKey.set(String(r[secondaryKey] ?? ''), r));

  const mergeMatched = (primaryRow: TableRow, secondaryRow?: TableRow): TableRow => {
    const merged: TableRow = { ...primaryRow };
    if (secondaryRow) {
      Object.keys(secondaryRow).forEach((k) => {
        if (k === secondaryKey) return;
        const targetKey = k in merged ? `${k} (${step.secondaryBucket})` : k;
        merged[targetKey] = secondaryRow[k];
      });
    }
    return merged;
  };

  let rows: TableRow[];
  if (step.mode === 'inner') {
    rows = data.rows
      .filter((r) => secondaryByKey.has(String(r[step.joinField] ?? '')))
      .map((r) => mergeMatched(r, secondaryByKey.get(String(r[step.joinField] ?? ''))));
  } else {
    rows = data.rows.map((r) => mergeMatched(r, secondaryByKey.get(String(r[step.joinField] ?? ''))));
  }
  return { rows, columns: deriveColumns(rows) };
}

function stepJoinByLabels(data: TableData, step: JoinByLabelsStep, buckets: BucketMap): TableData {
  const labelField = step.labelField;
  if (!labelField) return data;
  const secondary = getBucketRows(buckets, step.secondaryBucket);
  const secondaryByLabel = new Map<string, TableRow>();
  secondary.forEach((r) => {
    const label = String(r[labelField] ?? rowLabel(r));
    if (label) secondaryByLabel.set(label, r);
  });
  const rows = data.rows.map((row) => {
    const label = String(row[labelField] ?? rowLabel(row));
    const match = secondaryByLabel.get(label);
    if (!match) return row;
    const merged: TableRow = { ...row };
    Object.keys(match).forEach((k) => {
      const targetKey = k in merged ? `${k} (${step.secondaryBucket})` : k;
      merged[targetKey] = match[k];
    });
    return merged;
  });
  return { rows, columns: deriveColumns(rows) };
}

function stepMerge(data: TableData, step: MergeStep, buckets: BucketMap): TableData {
  const secondaryRows = (step.secondaryBuckets || []).flatMap((b) => getBucketRows(buckets, b));
  if (secondaryRows.length === 0) return data;
  const secondaryColumns = deriveColumns(secondaryRows);
  const sharedField = data.columns.find((c) => secondaryColumns.includes(c));
  if (!sharedField) {
    // No shared key to merge on - fall back to appending rows (same as concatenate).
    const rows = [...data.rows, ...secondaryRows];
    return { rows, columns: deriveColumns(rows) };
  }
  const secondaryByKey = new Map<string, TableRow>();
  secondaryRows.forEach((r) => secondaryByKey.set(String(r[sharedField] ?? ''), r));
  const matchedKeys = new Set<string>();
  const rows = data.rows.map((row) => {
    const key = String(row[sharedField] ?? '');
    const match = secondaryByKey.get(key);
    if (!match) return row;
    matchedKeys.add(key);
    return { ...row, ...match };
  });
  // Append secondary rows that had no counterpart in the primary table.
  secondaryByKey.forEach((row, key) => {
    if (!matchedKeys.has(key)) rows.push(row);
  });
  return { rows, columns: deriveColumns(rows) };
}

function stepSeriesToRows(data: TableData, step: SeriesToRowsStep, buckets: BucketMap): TableData {
  const labelField = step.sourceLabelField || 'source';
  const primaryTagged = data.rows.map((r) => ({ [labelField]: 'Primary', ...r }));
  const secondaryTagged = (step.secondaryBuckets || []).flatMap((b) =>
    getBucketRows(buckets, b).map((r) => ({ [labelField]: b, ...r })),
  );
  const rows = [...primaryTagged, ...secondaryTagged];
  return { rows, columns: deriveColumns(rows) };
}

function stepConfigFromResults(data: TableData, step: ConfigFromResultsStep, buckets: BucketMap): TableData {
  if (!step.matchField || !step.copyFields || step.copyFields.length === 0) return data;
  const source = getBucketRows(buckets, step.sourceBucket);
  const sourceByKey = new Map<string, TableRow>();
  source.forEach((r) => sourceByKey.set(String(r[step.matchField] ?? ''), r));
  const rows = data.rows.map((row) => {
    const match = sourceByKey.get(String(row[step.matchField] ?? ''));
    if (!match) return row;
    const merged: TableRow = { ...row };
    step.copyFields.forEach((f) => {
      const targetKey = f in merged ? `${f} (from ${step.sourceBucket})` : f;
      merged[targetKey] = match[f];
    });
    return merged;
  });
  return { rows, columns: deriveColumns(rows) };
}

// ---- Pipeline entry point ---------------------------------------------------

export function applyTransformationStep(data: TableData, step: TransformationStep, buckets: BucketMap): TableData {
  switch (step.type) {
    case 'reduce':
      return stepReduce(data, step);
    case 'filterByValue':
      return stepFilterByValue(data, step);
    case 'filterFieldsByName':
      return stepFilterFieldsByName(data, step);
    case 'organizeFields':
      return stepOrganizeFields(data, step);
    case 'renameByRegex':
      return stepRenameByRegex(data, step);
    case 'sortBy':
      return stepSortBy(data, step);
    case 'groupBy':
      return stepGroupBy(data, step);
    case 'limit':
      return stepLimit(data, step);
    case 'formatString':
      return stepFormatString(data, step);
    case 'formatTime':
      return stepFormatTime(data, step);
    case 'convertFieldType':
      return stepConvertFieldType(data, step);
    case 'rowsToFields':
      return stepRowsToFields(data, step);
    case 'transpose':
      return stepTranspose(data);
    case 'concatenateFields':
      return stepConcatenateFields(data, step, buckets);
    case 'joinByField':
      return stepJoinByField(data, step, buckets);
    case 'joinByLabels':
      return stepJoinByLabels(data, step, buckets);
    case 'merge':
      return stepMerge(data, step, buckets);
    case 'seriesToRows':
      return stepSeriesToRows(data, step, buckets);
    case 'configFromResults':
      return stepConfigFromResults(data, step, buckets);
    default:
      return data;
  }
}

export function applyTransformationPipeline(
  rows: TableRow[],
  steps: TransformationStep[] | undefined,
  buckets: BucketMap,
): TableData {
  let data: TableData = { rows, columns: deriveColumns(rows) };
  if (!steps || steps.length === 0) return data;
  for (const step of steps) {
    try {
      data = applyTransformationStep(data, step, buckets);
    } catch {
      // A misconfigured step (e.g. mid-edit in the UI) must never crash the
      // preview or the live viewer - skip it and keep the pipeline running.
      continue;
    }
  }
  return data;
}
