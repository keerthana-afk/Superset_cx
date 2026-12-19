export type ConnectorType = "mssql" | "postgres" | "mysql" | "mongodb" | "opensearch" | "csv" | "cache";

export const SQL_TYPES: ConnectorType[] = ["mssql", "postgres", "mysql"];
export const TARGET_TYPES: ConnectorType[] = ["mssql", "postgres", "mysql", "mongodb"];

export type Row = Record<string, any>;

export interface ConnectionConfig {
  id?: number;
  name: string;
  type: ConnectorType;
  host?: string | null;
  port?: number | null;
  database?: string | null;
  username?: string | null;
  password?: string | null;
  options: Record<string, any>;
}

export interface ColumnInfo {
  name: string;
  dataType: string; // lower-case native type name
  size?: number | null; // character length; -1 or null = unlimited
  precision?: number | null;
  scale?: number | null;
  nullable?: boolean;
  identity?: boolean;
  generated?: boolean;
  hasDefault?: boolean;
  kind: ColumnKind;
}

export type ColumnKind = "text" | "integer" | "bigint" | "decimal" | "float" | "boolean" | "datetime" | "date" | "time" | "binary" | "json" | "other";

export interface ObjectInfo {
  name: string;
  schema?: string | null;
  kind: "table" | "view" | "collection" | "index" | "file";
  detail?: string | null;
}

export interface TestResult {
  ok: boolean;
  message: string;
  version?: string | null;
}

export interface ExtractRequest {
  // Query text with {{placeholders}}; for tables/collections an object name is enough.
  query?: string | null;
  object?: string | null;
  vars: TemplateVars;
  batchSize: number;
  limit?: number | null;
  preserveJsonText?: boolean;
}

export interface ExtractResult {
  columns: () => ColumnInfo[];
  batches: AsyncGenerator<Row[]>;
}

export interface TemplateVars {
  [key: string]: Date | string | number | null | undefined;
}

export interface Connector {
  readonly type: ConnectorType;
  test(): Promise<TestResult>;
  listObjects(): Promise<ObjectInfo[]>;
  describe(object: string): Promise<ColumnInfo[]>;
  extract(req: ExtractRequest): Promise<ExtractResult>;
  now?(): Promise<Date>;
  openLoader?(): Promise<Loader>;
  close(): Promise<void>;
}

export interface TableRef {
  schema?: string | null;
  table: string;
}

export interface Loader {
  readonly dialect: ConnectorType;
  begin(): Promise<void>;
  commit(): Promise<void>;
  rollback(): Promise<void>;
  release(): Promise<void>;
  getColumns(ref: TableRef): Promise<ColumnInfo[]>;
  createTable(ref: TableRef, columns: ColumnInfo[]): Promise<void>;
  countWindow(ref: TableRef, column: ColumnInfo, start: Date, end: Date, textDateStyle?: string | null): Promise<number>;
  deleteWindow(ref: TableRef, column: ColumnInfo, start: Date, end: Date, textDateStyle?: string | null): Promise<number>;
  countAll(ref: TableRef): Promise<number>;
  deleteAll(ref: TableRef): Promise<number>;
  deleteByKeys(ref: TableRef, keys: ColumnInfo[], rows: Row[]): Promise<number>;
  insertBatch(ref: TableRef, columns: ColumnInfo[], rows: any[][]): Promise<number>;
  exec(sql: string, params?: any[]): Promise<{ rowsAffected: number; rows: Row[] }>;
  callProcedure(name: string, params: { name?: string; value: any }[]): Promise<number>;
  quote(identifier: string): string;
  qualified(ref: TableRef): string;
  placeholder(index: number): string;
}

export type LoadStrategy =
  | "append"
  | "incremental"
  | "upsert"
  | "current_day_replace"
  | "previous_day_replace"
  | "catch_up"
  | "full_refresh"
  | "stored_procedure";

export const LOAD_STRATEGIES: LoadStrategy[] = [
  "append",
  "incremental",
  "upsert",
  "current_day_replace",
  "previous_day_replace",
  "catch_up",
  "full_refresh",
  "stored_procedure",
];

export interface TransformStep {
  op: string;
  args?: Record<string, any>;
}

export interface MappingRule {
  source?: string | null; // source column; empty when the value is constant / derived
  target: string;
  transforms?: TransformStep[];
  type?: string | null; // optional explicit cast (string|int|bigint|float|decimal|bool|datetime|date)
  enabled?: boolean;
}

export interface Window {
  start: Date | null;
  end: Date | null; // exclusive
  lastDay?: Date | null; // last day fully loaded (catch-up / previous day)
  skip?: string | null; // reason to skip the run
}
