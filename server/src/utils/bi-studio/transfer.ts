/**
 * Import / export of BI assets using Superset's own versioned ZIP bundles.
 *
 *   dashboard export → dashboard + its charts + datasets + database connections
 *   chart export     → chart + dataset + database
 *   dataset export   → dataset + database
 *   database export  → database (passwords are never included)
 *
 * Importing a bundle that contains database connections needs their passwords
 * (Superset strips them on export). When they are missing, Superset rejects the
 * import and we report which connections need one so the UI can ask for it.
 */
import { GraphQLError } from "graphql";
import { supersetErrorText, supersetRaw } from "./superset-api";
import { prepareDashboardsForExport } from "./bi-service";

export type AssetKind = "dashboard" | "chart" | "dataset" | "database";
const KINDS: AssetKind[] = ["dashboard", "chart", "dataset", "database"];
const MAX_BYTES = 30 * 1024 * 1024;

const bad = (message: string) => new GraphQLError(message, { extensions: { code: "BAD_USER_INPUT" } });

function checkKind(kind: string): AssetKind {
  if (!KINDS.includes(kind as AssetKind)) throw bad(`Unknown asset type "${kind}"`);
  return kind as AssetKind;
}

export async function exportAssets(kind: string, ids: number[]) {
  const k = checkKind(kind);
  const list = (ids || []).map(Number).filter((n) => Number.isInteger(n) && n > 0);
  if (!list.length) throw bad("Select at least one item to export");

  if (k === "dashboard") await prepareDashboardsForExport(list);
  const res = await supersetRaw("GET", `/api/v1/${k}/export/`, { query: list });
  if (!res.ok) {
    throw new GraphQLError(supersetErrorText(res.status, res.json), {
      extensions: { code: res.status === 404 ? "NOT_FOUND" : "BI_ERROR", status: res.status },
    });
  }
  const disposition = res.headers.get("content-disposition") || "";
  const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition);
  const stamp = new Date().toISOString().slice(0, 19).replace(/[-:T]/g, "");
  const filename = match ? decodeURIComponent(match[1]) : `${k}_export_${stamp}.zip`;
  return { filename, contentType: "application/zip", base64: res.buffer.toString("base64"), size: res.buffer.length };
}

/** Pulls "<file>.yaml: <reason>" pairs out of a Superset import error. */
function importIssues(body: any): Array<{ file: string; message: string }> {
  const out: Array<{ file: string; message: string }> = [];
  for (const err of body?.errors || []) {
    for (const [file, detail] of Object.entries(err?.extra || {})) {
      if (!/\.ya?ml$/i.test(file)) continue;
      const text = JSON.stringify(detail).replace(/[{}\[\]"]/g, " ").replace(/_schema\s*:/g, "").replace(/\s+/g, " ").trim();
      out.push({ file, message: text });
    }
  }
  return out;
}

export async function importAssets(
  kind: string,
  input: { base64: string; filename?: string; overwrite?: boolean; passwords?: Record<string, string> },
) {
  const k = checkKind(kind);
  const raw = String(input?.base64 || "").replace(/^data:[^,]*,/, "");
  if (!raw) throw bad("Choose a ZIP file to import");
  const bytes = Buffer.from(raw, "base64");
  if (bytes.length > MAX_BYTES) throw bad("The file is too large (max 30 MB)");
  if (bytes.length < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
    throw bad("This is not a ZIP file. Import a file that was exported from BI Studio or Superset.");
  }

  const form = new FormData();
  const name = /\.zip$/i.test(input.filename || "") ? String(input.filename) : `${k}_import.zip`;
  form.append("formData", new Blob([bytes], { type: "application/zip" }), name);
  form.append("overwrite", input.overwrite ? "true" : "false");
  const passwords = Object.fromEntries(
    Object.entries(input.passwords || {}).filter(([f, p]) => /^databases\/.+\.ya?ml$/i.test(f) && typeof p === "string" && p !== ""),
  );
  if (Object.keys(passwords).length) form.append("passwords", JSON.stringify(passwords));

  const res = await supersetRaw("POST", `/api/v1/${k}/import/`, { form });
  if (res.ok) return { ok: true, message: "Imported successfully" };

  const issues = importIssues(res.json);
  const needsPasswords = issues.filter((i) => /password/i.test(i.message) && /^databases\//i.test(i.file)).map((i) => i.file);
  const alreadyExists = issues.filter((i) => /already exists|overwrite/i.test(i.message)).map((i) => i.file);
  let message = supersetErrorText(res.status, res.json);
  if (needsPasswords.length) message = "Some database connections in this file need their password.";
  else if (alreadyExists.length) message = "Some items in this file already exist. Turn on \"Overwrite existing\" to replace them.";
  else if (/not a valid|bundle|metadata\.yaml/i.test(message)) message = `This file can't be imported as ${k}s: ${message}`;
  return { ok: false, message, needsPasswords, alreadyExists, issues };
}
