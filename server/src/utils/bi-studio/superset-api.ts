/**
 * Server-side gateway to the headless Superset REST API.
 *
 * The browser NEVER talks to Superset. Every BI Studio operation goes
 * CX client → CX GraphQL (CX auth + permissions) → this module → Superset,
 * using the single CX service account configured in General Settings / env.
 */
import { GraphQLError } from "graphql";
import {
  getAccessToken,
  getSupersetBaseUrl,
  resetSupersetAuthCache,
} from "../superset-client";

type Method = "GET" | "POST" | "PUT" | "DELETE";

// ── Rison (Superset list-API query encoding) ─────────────────────────────
const RISON_ID = /^[a-zA-Z_][a-zA-Z0-9_\-./~]*$/;

const risonString = (s: string) =>
  RISON_ID.test(s) && !["t", "f", "n"].includes(s)
    ? s
    : `'${s.replace(/!/g, "!!").replace(/'/g, "!'")}'`;

export function rison(value: any): string {
  if (value === null || value === undefined) return "!n";
  if (value === true) return "!t";
  if (value === false) return "!f";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "!n";
  if (typeof value === "string") return risonString(value);
  if (Array.isArray(value)) return `!(${value.map(rison).join(",")})`;
  const parts = Object.keys(value)
    .filter((k) => value[k] !== undefined)
    .map((k) => `${risonString(k)}:${rison(value[k])}`);
  return `(${parts.join(",")})`;
}

// ── CSRF (Superset requires it on mutating API calls) ────────────────────
let csrfCache: { token: string; cookie: string; expiresAt: number } | null = null;

function readCookies(headers: Headers): string {
  const getter = (headers as any).getSetCookie;
  const raw: string[] =
    typeof getter === "function" ? getter.call(headers) : [headers.get("set-cookie") || ""];
  return raw
    .map((c) => String(c).split(";")[0].trim())
    .filter((c) => c.includes("="))
    .join("; ");
}

async function getCsrf(base: string, accessToken: string) {
  if (csrfCache && csrfCache.expiresAt > Date.now()) return csrfCache;
  const res = await fetch(`${base}/api/v1/security/csrf_token/`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) throw new Error(`Superset CSRF token request failed (HTTP ${res.status})`);
  const data: any = await res.json();
  csrfCache = {
    token: data?.result || "",
    cookie: readCookies(res.headers),
    expiresAt: Date.now() + 10 * 60 * 1000,
  };
  return csrfCache;
}

function extractError(status: number, body: any, text: string): string {
  const msg =
    body?.message ||
    body?.errors?.[0]?.message ||
    body?.error ||
    body?.msg ||
    (text && text.length < 500 ? text : "");
  if (typeof msg === "object") {
    // Marshmallow validation errors: { field: ["msg"] }
    return Object.entries(msg)
      .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.map((x) => (typeof x === "object" ? JSON.stringify(x) : x)).join(", ") : JSON.stringify(v)}`)
      .join("; ");
  }
  return msg || `Superset request failed (HTTP ${status})`;
}

/** Authenticated Superset API call. Retries once after re-login on 401. */
export async function supersetRequest<T = any>(
  method: Method,
  path: string,
  options: { body?: any; query?: any } = {},
  _retried = false,
): Promise<T> {
  const base = await getSupersetBaseUrl();
  if (!base) {
    throw new GraphQLError("BI engine is not configured. Set the Superset URL in General Settings → BI Tools.", {
      extensions: { code: "BI_NOT_CONFIGURED" },
    });
  }

  let accessToken: string;
  try {
    accessToken = await getAccessToken();
  } catch (err: any) {
    throw new GraphQLError(`BI engine login failed: ${err?.message || err}`, {
      extensions: { code: "BI_UNAVAILABLE" },
    });
  }

  const headers: Record<string, string> = {
    Authorization: `Bearer ${accessToken}`,
    Accept: "application/json",
    Referer: base,
  };
  if (method !== "GET") {
    const csrf = await getCsrf(base, accessToken);
    headers["X-CSRFToken"] = csrf.token;
    if (csrf.cookie) headers.Cookie = csrf.cookie;
  }
  if (options.body !== undefined) headers["Content-Type"] = "application/json";

  const qs = options.query !== undefined ? `?q=${encodeURIComponent(rison(options.query))}` : "";

  let res: Response;
  try {
    res = await fetch(`${base}${path}${qs}`, {
      method,
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch (err: any) {
    throw new GraphQLError("BI engine is unreachable. Please check that Superset is running.", {
      extensions: { code: "BI_UNAVAILABLE", detail: err?.message },
    });
  }

  if ((res.status === 401 || (res.status === 400 && method !== "GET")) && !_retried) {
    // Expired JWT or stale CSRF session → re-authenticate once.
    const peek = await res.clone().text().catch(() => "");
    if (res.status === 401 || /csrf/i.test(peek)) {
      resetSupersetAuthCache();
      csrfCache = null;
      return supersetRequest<T>(method, path, options, true);
    }
  }

  const text = await res.text();
  let body: any = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = null;
  }

  if (!res.ok) {
    throw new GraphQLError(extractError(res.status, body, text), {
      extensions: { code: res.status === 404 ? "NOT_FOUND" : "BI_ERROR", status: res.status },
    });
  }
  return body as T;
}

export const ss = {
  get: <T = any>(path: string, query?: any) => supersetRequest<T>("GET", path, { query }),
  post: <T = any>(path: string, body?: any) => supersetRequest<T>("POST", path, { body: body ?? {} }),
  put: <T = any>(path: string, body?: any) => supersetRequest<T>("PUT", path, { body: body ?? {} }),
  del: <T = any>(path: string) => supersetRequest<T>("DELETE", path),
};

export async function supersetHealth(): Promise<{ configured: boolean; reachable: boolean; message?: string }> {
  const base = await getSupersetBaseUrl().catch(() => "");
  if (!base) return { configured: false, reachable: false, message: "Superset URL not configured" };
  try {
    await ss.get("/api/v1/database/", { page: 0, page_size: 1, columns: ["id"] });
    return { configured: true, reachable: true };
  } catch (err: any) {
    return { configured: true, reachable: false, message: err?.message };
  }
}

/**
 * Raw Superset call for binary downloads (ZIP export) and multipart uploads
 * (ZIP import). Same auth / CSRF / retry handling as supersetRequest, but
 * returns the status, headers and raw bytes instead of throwing on HTTP errors.
 */
export async function supersetRaw(
  method: Method,
  path: string,
  options: { query?: any; form?: FormData } = {},
  _retried = false,
): Promise<{ status: number; ok: boolean; headers: Headers; buffer: Buffer; json: any }> {
  const base = await getSupersetBaseUrl();
  if (!base) {
    throw new GraphQLError("BI engine is not configured. Set the Superset URL in General Settings → BI Tools.", {
      extensions: { code: "BI_NOT_CONFIGURED" },
    });
  }
  let accessToken: string;
  try {
    accessToken = await getAccessToken();
  } catch (err: any) {
    throw new GraphQLError(`BI engine login failed: ${err?.message || err}`, { extensions: { code: "BI_UNAVAILABLE" } });
  }
  // Accept: JSON makes Superset return JSON errors (422) instead of an HTML 500 page.
  const headers: Record<string, string> = { Authorization: `Bearer ${accessToken}`, Referer: base, Accept: "application/json, application/zip" };
  if (method !== "GET") {
    const csrf = await getCsrf(base, accessToken);
    headers["X-CSRFToken"] = csrf.token;
    if (csrf.cookie) headers.Cookie = csrf.cookie;
  }
  const qs = options.query !== undefined ? `?q=${encodeURIComponent(rison(options.query))}` : "";

  let res: Response;
  try {
    // fetch sets the multipart Content-Type (with boundary) itself for FormData.
    res = await fetch(`${base}${path}${qs}`, { method, headers, body: options.form });
  } catch (err: any) {
    throw new GraphQLError("BI engine is unreachable. Please check that Superset is running.", {
      extensions: { code: "BI_UNAVAILABLE", detail: err?.message },
    });
  }
  if ((res.status === 401 || (res.status === 400 && method !== "GET")) && !_retried) {
    const peek = await res.clone().text().catch(() => "");
    if (res.status === 401 || /csrf/i.test(peek)) {
      resetSupersetAuthCache();
      csrfCache = null;
      return supersetRaw(method, path, options, true);
    }
  }
  const buffer = Buffer.from(await res.arrayBuffer());
  let json: any = null;
  if (!(res.headers.get("content-type") || "").includes("zip")) {
    try {
      json = JSON.parse(buffer.toString("utf8"));
    } catch {
      json = null;
    }
  }
  return { status: res.status, ok: res.ok, headers: res.headers, buffer, json };
}

/** Superset error text from a JSON error body (same rules as supersetRequest). */
export const supersetErrorText = (status: number, body: any) => extractError(status, body, "");
