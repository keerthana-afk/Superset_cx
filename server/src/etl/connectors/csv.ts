import fs from "fs";
import path from "path";
import { parse } from "csv-parse";
import { ColumnInfo, ConnectionConfig, Connector, ExtractRequest, ExtractResult, ObjectInfo, Row, TestResult } from "../types";
import { etlConfig } from "../config";

export interface CsvOptions {
  folderPath: string;
  processedPath: string;
  failedPath: string;
  filePattern: string;
  delimiter: string;
  encoding: string;
  hasHeader: boolean;
  trim: boolean;
  stableSeconds: number;
}

export const csvOptions = (o: Record<string, any>): CsvOptions => ({
  folderPath: String(o.folderPath || "").trim(),
  processedPath: String(o.processedPath || "").trim(),
  failedPath: String(o.failedPath || "").trim(),
  filePattern: String(o.filePattern || "*.csv").trim() || "*.csv",
  delimiter: o.delimiter ? String(o.delimiter).replace("\\t", "\t") : ",",
  encoding: String(o.encoding || "utf-8"),
  hasHeader: o.hasHeader !== false,
  trim: o.trim !== false,
  stableSeconds: Number.isFinite(Number(o.stableSeconds)) ? Number(o.stableSeconds) : 10,
});

export const assertAllowedFolder = (folder: string, label: string) => {
  if (!folder) throw new Error(`${label} is not configured`);
  if (!path.isAbsolute(folder)) throw new Error(`${label} must be an absolute path`);
  const roots = etlConfig.allowedCsvRoots;
  if (roots.length) {
    const resolved = path.resolve(folder).toLowerCase();
    if (!roots.some((r) => resolved.startsWith(path.resolve(r).toLowerCase()))) {
      throw new Error(`${label} is outside the allowed folders (ETL_CSV_ALLOWED_ROOTS)`);
    }
  }
  return path.resolve(folder);
};

// "*.csv", "AACC_*_????????.csv" → RegExp (case-insensitive)
export const globToRegex = (glob: string) =>
  new RegExp(
    "^" +
      glob
        .split("")
        .map((ch) => (ch === "*" ? ".*" : ch === "?" ? "." : /[.+^${}()|[\]\\]/.test(ch) ? "\\" + ch : ch))
        .join("") +
      "$",
    "i",
  );

export const listCsvFiles = async (opts: CsvOptions) => {
  const folder = assertAllowedFolder(opts.folderPath, "CSV folder");
  const re = globToRegex(opts.filePattern);
  const entries = await fs.promises.readdir(folder, { withFileTypes: true });
  const files = [];
  for (const e of entries) {
    if (!e.isFile() || !re.test(e.name)) continue;
    const st = await fs.promises.stat(path.join(folder, e.name));
    files.push({ name: e.name, size: st.size, modifiedAt: st.mtime, fullPath: path.join(folder, e.name) });
  }
  return files.sort((a, b) => a.modifiedAt.getTime() - b.modifiedAt.getTime());
};

const decoderStream = async function* (file: string, encoding: string) {
  const enc = encoding.toLowerCase().replace(/_/g, "-");
  const stream = fs.createReadStream(file);
  if (enc === "utf-8" || enc === "utf8") {
    for await (const chunk of stream) yield chunk;
    return;
  }
  const dec = new TextDecoder(enc as any);
  for await (const chunk of stream) yield dec.decode(chunk as Buffer, { stream: true });
  const tail = dec.decode();
  if (tail) yield tail;
};

// Streams rows of one CSV file. Header names are trimmed; without a header columns are column1..n.
export const readCsv = (file: string, opts: CsvOptions, batchSize: number, limit?: number | null) => {
  let columns: ColumnInfo[] = [];
  let headerRow: string[] | null = null;
  const parser = parse({
    delimiter: opts.delimiter,
    bom: true,
    columns: opts.hasHeader
      ? (header: string[]) => {
          headerRow = header.map((h) => String(h).trim());
          columns = headerRow.map((h) => ({ name: h, dataType: "varchar", kind: "text" }) as ColumnInfo);
          return headerRow;
        }
      : false,
    skip_empty_lines: true,
    trim: opts.trim,
    relax_quotes: true,
    relax_column_count: false,
  });

  async function* gen(): AsyncGenerator<Row[]> {
    const source = decoderStream(file, opts.encoding);
    const pump = (async () => {
      try {
        for await (const chunk of source) {
          if (parser.destroyed) break;
          if (!parser.write(chunk)) {
            // also wake on close: a parser destroyed early (file abandoned) never emits drain
            await new Promise<void>((r) => {
              const done = () => {
                parser.off("drain", done);
                parser.off("close", done);
                r();
              };
              parser.once("drain", done);
              parser.once("close", done);
            });
            if (parser.destroyed) break;
          }
        }
        if (!parser.destroyed) parser.end();
      } catch (e) {
        parser.destroy(e as Error);
      }
    })();
    let batch: Row[] = [];
    let seen = 0;
    try {
      for await (const rec of parser) {
        let row: Row;
        if (Array.isArray(rec)) {
          if (!columns.length) columns = rec.map((_: any, i: number) => ({ name: `column${i + 1}`, dataType: "varchar", kind: "text" }) as ColumnInfo);
          row = {};
          columns.forEach((c, i) => (row[c.name] = rec[i] === undefined ? null : rec[i]));
        } else row = rec;
        batch.push(row);
        seen++;
        if (batch.length >= batchSize) {
          yield batch;
          batch = [];
        }
        if (limit && seen >= limit) break;
      }
      if (batch.length) yield batch;
    } finally {
      parser.destroy();
      await pump.catch(() => undefined);
    }
  }
  return { columns: () => columns, header: () => headerRow, batches: gen() };
};

export class CsvConnector implements Connector {
  readonly type = "csv" as const;
  readonly opts: CsvOptions;

  constructor(private cfg: ConnectionConfig) {
    this.opts = csvOptions(cfg.options || {});
  }

  async test(): Promise<TestResult> {
    const folder = assertAllowedFolder(this.opts.folderPath, "CSV folder");
    await fs.promises.access(folder, fs.constants.R_OK | fs.constants.W_OK);
    const notes: string[] = [];
    for (const [label, p] of [
      ["Processed folder", this.opts.processedPath],
      ["Failed folder", this.opts.failedPath],
    ]) {
      if (!p) {
        notes.push(`${label} not set`);
        continue;
      }
      const resolved = assertAllowedFolder(p, label);
      const exists = fs.existsSync(resolved);
      notes.push(`${label} ${exists ? "ok" : "will be created"}`);
    }
    const files = await listCsvFiles(this.opts);
    return { ok: true, message: `Folder readable, ${files.length} matching file(s). ${notes.join(", ")}` };
  }

  async listObjects(): Promise<ObjectInfo[]> {
    const files = await listCsvFiles(this.opts);
    return files.map((f) => ({
      name: f.name,
      kind: "file" as const,
      detail: `${(f.size / 1024).toFixed(1)} KB · ${f.modifiedAt.toISOString()}`,
    }));
  }

  resolveFile(name: string) {
    const folder = assertAllowedFolder(this.opts.folderPath, "CSV folder");
    return path.join(folder, path.basename(name));
  }

  async describe(object: string): Promise<ColumnInfo[]> {
    const r = readCsv(this.resolveFile(object), this.opts, 10, 10);
    for await (const _b of r.batches) break;
    return r.columns();
  }

  async extract(req: ExtractRequest): Promise<ExtractResult> {
    let file = req.object;
    if (!file) {
      const files = await listCsvFiles(this.opts);
      if (!files.length) throw new Error("No matching CSV file in the folder");
      file = files[0].name;
    }
    const r = readCsv(this.resolveFile(file), this.opts, req.batchSize, req.limit);
    return { columns: r.columns, batches: r.batches };
  }

  async close() {}
}
