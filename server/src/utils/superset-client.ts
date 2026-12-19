import { getBiConfig } from "./bi-env-config";

type RlsRule = { clause: string; dataset?: number };

type SupersetConfig = {
  baseUrl: string;
  embedUrl: string;
  username: string;
  password: string;
  provider: string;
};

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: any) => UUID_RE.test(String(v || ""));

/**
 * Thrown when a dashboard must NOT be embedded: embedding is disabled in
 * Superset, or it is enabled with an empty allowed_domains list (which
 * Superset treats as "any origin may embed"). Never auto-fixed by the server —
 * an admin must set allowed domains in Embedded Settings.
 */
export class SupersetEmbedNotAllowedError extends Error {
  reason: "EMBED_DISABLED" | "NO_ALLOWED_DOMAINS";
  constructor(reason: "EMBED_DISABLED" | "NO_ALLOWED_DOMAINS", message: string) {
    super(message);
    this.name = "SupersetEmbedNotAllowedError";
    this.reason = reason;
  }
}

/** "https://app.example.com/path" → "https://app.example.com" ("" if invalid). */
export const toOrigin = (value: any): string => {
  try {
    let v = String(value || "").trim();
    if (!v) return "";
    if (!/^https?:\/\//i.test(v)) v = `https://${v}`;
    return new URL(v).origin.toLowerCase();
  } catch {
    return "";
  }
};

/**
 * Logs into Superset with the service account configured via General Settings
 * (BI_TOOLS) or env vars and returns an access token. This NEVER runs in the
 * browser — SUPERSET_USERNAME / SUPERSET_PASSWORD are never exposed.
 */
let cachedAccessToken: {
  token: string;
  expiresAt: number;
  cacheKey: string;
} | null = null;
let cachedCsrfToken: {
  csrfToken: string;
  cookie: string;
  expiresAt: number;
  cacheKey: string;
} | null = null;
let cachedWebSession: {
  cookie: string;
  csrfToken: string;
  expiresAt: number;
  cacheKey: string;
} | null = null;

const configCacheKey = (cfg: SupersetConfig) =>
  `${cfg.baseUrl}|${cfg.username}`;

const normalizeConfig = (cfg: any): SupersetConfig => ({
  ...cfg,
  baseUrl: String(cfg?.baseUrl || "").replace(/\/+$/, ""),
  embedUrl: String(cfg?.embedUrl || cfg?.baseUrl || "").replace(/\/+$/, ""),
});

async function resolveSupersetConfig(): Promise<SupersetConfig> {
  const { superset } = await getBiConfig();
  return normalizeConfig(superset);
}

function readSetCookies(headers: Headers): string[] {
  const getter = (headers as Headers & { getSetCookie?: () => string[] })
    .getSetCookie;
  const raw =
    typeof getter === "function"
      ? getter.call(headers)
      : [headers.get("set-cookie") || ""];
  return raw
    .map((cookie) => String(cookie).split(";")[0].trim())
    .filter((cookie) => cookie.includes("="));
}

function mergeCookieJar(current: string, incoming: string[]): string {
  const jar = new Map<string, string>();
  for (const part of `${current}; ${incoming.join("; ")}`.split(";")) {
    const trimmed = part.trim();
    if (!trimmed.includes("=")) continue;
    jar.set(trimmed.split("=")[0], trimmed);
  }
  return [...jar.values()].join("; ");
}

async function loginWithConfig(supersetConfig: SupersetConfig): Promise<string> {
  const cacheKey = configCacheKey(supersetConfig);
  if (
    cachedAccessToken &&
    cachedAccessToken.expiresAt > Date.now() &&
    cachedAccessToken.cacheKey === cacheKey
  ) {
    return cachedAccessToken.token;
  }

  if (!supersetConfig.baseUrl) {
    throw new Error(
      "Superset URL is not configured. Set it in General Settings → BI Tools (or SUPERSET_BASE_URL).",
    );
  }
  if (!supersetConfig.username || !supersetConfig.password) {
    throw new Error(
      "Superset username/password are not configured. Set them in General Settings → BI Tools.",
    );
  }

  let response;
  try {
    response = await fetch(`${supersetConfig.baseUrl}/api/v1/security/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: supersetConfig.username,
        password: supersetConfig.password,
        provider: supersetConfig.provider || "db",
        refresh: true,
      }),
    });
  } catch (err: any) {
    console.error(
      `[Superset Client] Network/fetch error while logging into Superset (${supersetConfig.baseUrl}):`,
      err,
    );
    throw new Error(
      "Superset connection failed. Please check network connectivity.",
    );
  }

  if (!response.ok) {
    const errorText = await response.text().catch(() => "");
    console.error(
      `[Superset Client] Login failed with HTTP status ${response.status}: ${errorText}`,
    );
    cachedAccessToken = null;
    if (response.status === 401 || response.status === 403) {
      throw new Error("Invalid Superset username or password.");
    }
    throw new Error("Superset authentication failed.");
  }

  const data = await response.json().catch((jsonErr) => {
    console.error(`[Superset Client] JSON Parse Error:`, jsonErr);
    throw new Error("Invalid response format from Superset server.");
  });

  if (!data.access_token) {
    throw new Error("Superset login failed. Access token missing.");
  }

  // Cache for 10 minutes
  cachedAccessToken = {
    token: data.access_token,
    expiresAt: Date.now() + 10 * 60 * 1000,
    cacheKey,
  };
  return data.access_token;
}

/**
 * Superset's JWT login does not always receive the same dashboard visibility
 * as the UI session (the API token can list fewer dashboards than the browser
 * for the same user). Catalog sync / lookups fall back to a UI session cookie.
 * The bearer token must NOT be sent together with this cookie — Superset then
 * ignores the session and applies the narrower API filter.
 */
async function getWebSession(
  supersetConfig: SupersetConfig,
): Promise<{ cookie: string; csrfToken: string }> {
  const cacheKey = configCacheKey(supersetConfig);
  if (
    cachedWebSession &&
    cachedWebSession.expiresAt > Date.now() &&
    cachedWebSession.cacheKey === cacheKey
  ) {
    return cachedWebSession;
  }

  const accessToken = await loginWithConfig(supersetConfig);
  const base = supersetConfig.baseUrl;

  const loginPage = await fetch(`${base}/login/`);
  let jar = mergeCookieJar("", readSetCookies(loginPage.headers));

  const apiLogin = await fetch(`${base}/api/v1/security/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(jar ? { Cookie: jar } : {}),
    },
    body: JSON.stringify({
      username: supersetConfig.username,
      password: supersetConfig.password,
      provider: supersetConfig.provider || "db",
      refresh: true,
    }),
  });
  jar = mergeCookieJar(jar, readSetCookies(apiLogin.headers));
  if (!apiLogin.ok) {
    throw new Error(`Superset browser login failed: HTTP ${apiLogin.status}`);
  }

  const csrfRes = await fetch(`${base}/api/v1/security/csrf_token/`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(jar ? { Cookie: jar } : {}),
    },
  });
  jar = mergeCookieJar(jar, readSetCookies(csrfRes.headers));
  const csrfData = await csrfRes.json().catch(() => ({}));
  const csrfToken = csrfData?.result;
  if (!csrfRes.ok || !csrfToken) {
    throw new Error("Superset browser login failed: CSRF token missing");
  }

  const formRes = await fetch(`${base}/login/`, {
    method: "POST",
    redirect: "manual",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Cookie: jar,
      Referer: `${base}/login/`,
      "X-CSRFToken": csrfToken,
    },
    body: new URLSearchParams({
      username: supersetConfig.username,
      password: supersetConfig.password,
      csrf_token: csrfToken,
    }).toString(),
  });
  jar = mergeCookieJar(jar, readSetCookies(formRes.headers));
  const location = formRes.headers.get("location") || "";
  if (
    formRes.status >= 400 ||
    location.includes("/login") ||
    (formRes.status !== 302 && formRes.status !== 303 && formRes.status !== 200)
  ) {
    throw new Error(
      `Superset browser login failed: HTTP ${formRes.status} ${location}`,
    );
  }

  let sessionCsrf = csrfToken;
  const csrfAfter = await fetch(`${base}/api/v1/security/csrf_token/`, {
    headers: { Cookie: jar, Referer: `${base}/` },
  });
  if (csrfAfter.ok) {
    jar = mergeCookieJar(jar, readSetCookies(csrfAfter.headers));
    const after = await csrfAfter.json().catch(() => ({}));
    if (after?.result) sessionCsrf = after.result;
  }

  cachedWebSession = {
    cookie: jar,
    csrfToken: sessionCsrf,
    expiresAt: Date.now() + 10 * 60 * 1000,
    cacheKey,
  };
  return cachedWebSession;
}

/** Drops cached Superset tokens/sessions (e.g. after a 401 or config change). */
export function resetSupersetAuthCache(): void {
  cachedAccessToken = null;
  cachedCsrfToken = null;
  cachedWebSession = null;
}

export async function getAccessToken(): Promise<string> {
  const cfg = await resolveSupersetConfig();
  return loginWithConfig(cfg);
}

/** Base URL actually used for API calls (trailing slash trimmed). */
export async function getSupersetBaseUrl(): Promise<string> {
  return (await resolveSupersetConfig()).baseUrl;
}

export async function testSupersetConnectionRaw(
  url?: string,
  username?: string,
  password?: string,
): Promise<boolean> {
  const { superset: supersetConfig } = await getBiConfig();
  const testUrl = String(url || supersetConfig.baseUrl || "").replace(/\/+$/, "");
  const testUsername = username || supersetConfig.username;
  const testPassword = password || supersetConfig.password;
  const testProvider = supersetConfig.provider || "db";

  console.log(`[Superset Test Connection] Base URL: ${testUrl}, user: ${testUsername}, provider: ${testProvider}`);

  let response;
  try {
    response = await fetch(`${testUrl}/api/v1/security/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: testUsername,
        password: testPassword,
        provider: testProvider,
        refresh: true,
      }),
    });
  } catch (e: any) {
    console.error(`[Superset Test Connection] Fetch connection error to ${testUrl}:`, e);
    throw new Error("Connection failed. Please check the URL.");
  }

  if (!response.ok) {
    const errorBody = await response.text().catch(() => "");
    console.error(
      `[Superset Test Connection] Authentication failed [HTTP ${response.status}]:`,
      errorBody,
    );
    if (response.status === 401 || response.status === 403) {
      throw new Error("Invalid username or password.");
    }
    throw new Error("Superset login failed. Authentication rejected.");
  }

  const data = await response.json().catch(() => {
    throw new Error("Invalid response from Superset. Please check the URL.");
  });

  if (!data.access_token) {
    throw new Error(
      "Invalid response from Superset. Please check the URL and credentials.",
    );
  }
  return true;
}

async function getCsrfToken(
  accessToken: string,
  supersetConfig: SupersetConfig,
): Promise<{ csrfToken: string; cookie: string }> {
  const cacheKey = configCacheKey(supersetConfig);
  if (
    cachedCsrfToken &&
    cachedCsrfToken.expiresAt > Date.now() &&
    cachedCsrfToken.cacheKey === cacheKey
  ) {
    return cachedCsrfToken;
  }

  const response = await fetch(
    `${supersetConfig.baseUrl}/api/v1/security/csrf_token/`,
    { headers: { Authorization: `Bearer ${accessToken}` } },
  );
  if (!response.ok) {
    throw new Error(`Superset CSRF token fetch failed: ${response.status}`);
  }

  const data = await response.json();
  const cookie = readSetCookies(response.headers).join("; ");

  cachedCsrfToken = {
    csrfToken: data.result,
    cookie,
    expiresAt: Date.now() + 10 * 60 * 1000,
    cacheKey,
  };
  return { csrfToken: data.result, cookie };
}

/**
 * Requests a short-lived guest token scoped to a single dashboard, optionally
 * with row-level-security rules, so the embedded iframe on the frontend never
 * sees the service-account credentials.
 *
 * Resolution order (same as AgnoCon):
 *   1. preferredNumericId (Superset dashboard id stored in `slug`) → live embed UUID
 *   2. dashboardUuid (catalog embed UUID / external_id)
 *   3. rematch by catalog UUID or exact title on the live dashboard list
 *   4. catalog UUID as-is
 * Embedding is auto-enabled when a dashboard has none, and a stale embed UUID
 * ("EmbeddedDashboard not found") is recreated and retried once.
 *
 * @param dashboardUuid      Catalog embed UUID, numeric Superset ID, or slug.
 * @param rlsRules           Optional Row Level Security rules.
 * @param preferredNumericId Superset numeric dashboard id (preferred over catalog UUID).
 * @param dashboardTitle     Optional title used to rematch when numeric ids are stale.
 */
export async function getSupersetGuestToken(
  dashboardUuid: string,
  rlsRules: RlsRule[] = [],
  preferredNumericId?: string,
  dashboardTitle?: string,
): Promise<{
  token: string;
  uuid: string;
  supersetDomain: string;
  resolvedNumericId?: string;
  allowedDomains: string[];
}> {
  const supersetConfig = await resolveSupersetConfig();
  const accessToken = await loginWithConfig(supersetConfig);
  const { csrfToken, cookie } = await getCsrfToken(accessToken, supersetConfig);
  const base = supersetConfig.baseUrl;

  const authHeaders: Record<string, string> = {
    Authorization: `Bearer ${accessToken}`,
  };
  const writeHeaders: Record<string, string> = {
    ...authHeaders,
    "Content-Type": "application/json",
    "X-CSRFToken": csrfToken,
    Referer: `${base}/`,
    ...(cookie ? { Cookie: cookie } : {}),
  };

  const sessionHeaders = async (write: boolean): Promise<Record<string, string>> => {
    const web = await getWebSession(supersetConfig);
    return {
      Cookie: web.cookie,
      Referer: `${base}/`,
      ...(write
        ? { "Content-Type": "application/json", "X-CSRFToken": web.csrfToken }
        : {}),
    };
  };

  // JWT can 404 dashboards the UI session can see. Retry those with the
  // browser session (without the bearer token).
  const fetchVisible = async (
    url: string,
    init: RequestInit = {},
    write = false,
  ): Promise<Response> => {
    const jwtHeaders = write ? writeHeaders : authHeaders;
    const first = await fetch(url, {
      ...init,
      headers: { ...jwtHeaders, ...(init.headers as Record<string, string>) },
    });
    if (first.status !== 404) return first;
    try {
      return await fetch(url, { ...init, headers: await sessionHeaders(write) });
    } catch (err: any) {
      console.warn(`[Superset Guest Token] Session fallback failed: ${err?.message || err}`);
      return first;
    }
  };

  // allowed_domains of the embed config that the guest token is minted for.
  let resolvedAllowedDomains: string[] = [];

  /**
   * Resolve a Superset ID/slug to the live EmbeddedDashboard UUID.
   *
   * SECURITY: READ-ONLY. Opening a dashboard never creates, deletes or changes
   * an embed config. It only returns a UUID when an admin has enabled
   * embedding AND set at least one allowed domain (Superset treats an empty
   * allowed_domains list as "any origin may embed", so it is refused).
   * Embedding is turned on only by an explicit admin save in Embedded Settings.
   */
  const resolveEmbeddedUuid = async (identifier: string): Promise<string | null> => {
    const id = encodeURIComponent(identifier);
    const dashRes = await fetchVisible(`${base}/api/v1/dashboard/${id}`);
    if (dashRes.status === 404) {
      throw new Error(
        `Dashboard "${identifier}" was not found in Superset. Run Sync Catalog.`,
      );
    }
    const dashTitle =
      (await dashRes.json().catch(() => null))?.result?.dashboard_title || dashboardTitle || identifier;

    const embedGetRes = await fetchVisible(`${base}/api/v1/dashboard/${id}/embedded`);
    if (!embedGetRes.ok && embedGetRes.status !== 404) {
      throw new Error(
        `Could not read embed settings for "${dashTitle}" (${embedGetRes.status}).`,
      );
    }
    if (!embedGetRes.ok) {
      throw new SupersetEmbedNotAllowedError(
        "EMBED_DISABLED",
        `Embedding is off for "${dashTitle}". Turn it on in Embedded Settings.`,
      );
    }
    const embedData = await embedGetRes.json().catch(() => null);
    const existingDomains: string[] = Array.isArray(embedData?.result?.allowed_domains)
      ? embedData.result.allowed_domains.filter((d: any) => String(d || "").trim())
      : [];
    if (existingDomains.length === 0) {
      throw new SupersetEmbedNotAllowedError(
        "NO_ALLOWED_DOMAINS",
        `"${dashTitle}" has no allowed domains. Add them in Embedded Settings.`,
      );
    }
    resolvedAllowedDomains = existingDomains;

    return embedData?.result?.uuid || null;
  };

  /** When catalog numeric ids are stale, rematch by dashboard UUID or exact title. */
  const rematchLiveDashboardId = async (): Promise<string | null> => {
    const q = encodeURIComponent(
      JSON.stringify({
        order_column: "changed_on",
        order_direction: "desc",
        page: 0,
        page_size: 1000,
      }),
    );
    const listRes = await fetch(`${base}/api/v1/dashboard/?q=${q}`, {
      headers: await sessionHeaders(false).catch(() => authHeaders),
    });
    if (!listRes.ok) return null;
    const listData = await listRes.json().catch(() => null);
    const rows: any[] = listData?.result || [];
    const titleNorm = String(dashboardTitle || "").trim().toLowerCase();
    const catalogUuid = isUuid(dashboardUuid) ? String(dashboardUuid).toLowerCase() : "";

    let match =
      (catalogUuid &&
        rows.find((r) => String(r?.uuid || "").toLowerCase() === catalogUuid)) ||
      null;
    if (!match && titleNorm) {
      const exact = rows.filter(
        (r) => String(r?.dashboard_title || "").trim().toLowerCase() === titleNorm,
      );
      match = exact.length === 1 ? exact[0] : null;
    }
    if (!match?.id) return null;
    console.log(
      `[Superset Guest Token] Rematched "${dashboardTitle || catalogUuid}" → live id "${match.id}"`,
    );
    return String(match.id);
  };

  const resolveCandidates = [preferredNumericId, dashboardUuid].filter(
    (v, i, arr): v is string => Boolean(v && String(v).trim() && arr.indexOf(v) === i),
  );

  let targetUuid: string | null = null;
  let resolveVia: string | null = null;
  let resolvedNumericId: string | undefined;
  let lastResolveErr: Error | null = null;
  let allCandidatesMissing = resolveCandidates.length > 0;

  for (const candidate of resolveCandidates) {
    try {
      const resolved = await resolveEmbeddedUuid(candidate);
      allCandidatesMissing = false;
      if (resolved) {
        targetUuid = resolved;
        resolveVia = candidate;
        if (!isUuid(candidate)) resolvedNumericId = candidate;
        break;
      }
    } catch (e: any) {
      // Embedding disabled / no allowed domains: a policy decision, not a
      // lookup failure — stop here, never fall through to other candidates.
      if (e instanceof SupersetEmbedNotAllowedError) throw e;
      lastResolveErr = e instanceof Error ? e : new Error(String(e?.message || e));
      if (!/was not found/i.test(lastResolveErr.message)) allCandidatesMissing = false;
      console.warn(`[Superset Guest Token] Resolve via "${candidate}" failed: ${lastResolveErr.message}`);
    }
  }

  // Stale numeric ids (common after a Superset rebuild / re-import).
  if (!targetUuid && (dashboardTitle || isUuid(dashboardUuid))) {
    try {
      const liveId = await rematchLiveDashboardId();
      if (liveId) {
        const resolved = await resolveEmbeddedUuid(liveId);
        if (resolved) {
          targetUuid = resolved;
          resolveVia = liveId;
          resolvedNumericId = liveId;
          allCandidatesMissing = false;
        }
      }
    } catch (e: any) {
      if (e instanceof SupersetEmbedNotAllowedError) throw e;
      lastResolveErr = e instanceof Error ? e : new Error(String(e?.message || e));
      console.warn(`[Superset Guest Token] Title/UUID rematch failed: ${lastResolveErr.message}`);
    }
  }

  // NOTE: there is intentionally no "use the catalog UUID blindly" fallback —
  // it would mint a token without verifying the dashboard's allowed domains.

  if (!targetUuid) {
    if (allCandidatesMissing && lastResolveErr) {
      throw new Error(
        `${lastResolveErr.message} Run Sync Catalog and try again.`,
      );
    }
    throw (
      lastResolveErr ||
      new Error(
        "Embedding is not enabled for this dashboard.",
      )
    );
  }

  console.log(
    `[Superset Guest Token] Using embed UUID "${targetUuid}"` +
      (resolveVia ? ` (resolved via "${resolveVia}")` : " (from catalog)"),
  );

  const makeGuestTokenRequest = (uuid: string) =>
    fetch(`${base}/api/v1/security/guest_token/`, {
      method: "POST",
      headers: writeHeaders,
      body: JSON.stringify({
        resources: [{ type: "dashboard", id: uuid }],
        rls: rlsRules,
        user: {
          username: supersetConfig.username,
          first_name: "Embed",
          last_name: "User",
        },
      }),
    });

  let response = await makeGuestTokenRequest(targetUuid);
  let guestErrorBody = response.ok ? "" : await response.text().catch(() => "");

  const embeddedNotFound =
    !response.ok &&
    response.status === 400 &&
    /EmbeddedDashboard not found/i.test(guestErrorBody);

  if (embeddedNotFound) {
    let recoveryId =
      resolveCandidates.find((c) => !isUuid(c)) ||
      (resolveVia && !isUuid(resolveVia) ? resolveVia : null);
    if (!recoveryId) {
      recoveryId = await rematchLiveDashboardId().catch(() => null);
    }
    console.warn(
      `[Superset Guest Token] UUID "${targetUuid}" rejected (EmbeddedDashboard not found). Recovery id: ${recoveryId || "(none)"}`,
    );
    if (recoveryId) {
      try {
        // Read-only: re-read the CURRENT embed UUID (it may have been re-created
        // by an admin). Never re-creates the embed config automatically.
        const freshUuid = await resolveEmbeddedUuid(String(recoveryId));
        if (freshUuid && freshUuid !== targetUuid) {
          targetUuid = freshUuid;
          if (!isUuid(recoveryId)) resolvedNumericId = String(recoveryId);
          response = await makeGuestTokenRequest(targetUuid);
          guestErrorBody = response.ok ? "" : await response.text().catch(() => "");
        }
      } catch (fallbackErr: any) {
        if (fallbackErr instanceof SupersetEmbedNotAllowedError) throw fallbackErr;
        console.warn(`[Superset Guest Token] Recovery failed: ${fallbackErr.message}`);
      }
    }
  } else if (!response.ok && response.status === 400 && resolveCandidates.length > 0) {
    try {
      const freshUuid = await resolveEmbeddedUuid(resolveCandidates[0]);
      if (freshUuid && freshUuid !== targetUuid) {
        targetUuid = freshUuid;
        response = await makeGuestTokenRequest(targetUuid);
        guestErrorBody = response.ok ? "" : await response.text().catch(() => "");
      }
    } catch (fallbackErr: any) {
      if (fallbackErr instanceof SupersetEmbedNotAllowedError) throw fallbackErr;
      console.warn(`[Superset Guest Token] Fallback lookup also failed: ${fallbackErr.message}`);
    }
  }

  if (!response.ok) {
    throw new Error(
      `Could not get an embed token (${response.status}).`,
    );
  }

  const data = await response.json();
  if (!data.token) {
    throw new Error("Superset did not return an embed token.");
  }

  return {
    token: data.token,
    uuid: targetUuid,
    resolvedNumericId,
    allowedDomains: resolvedAllowedDomains,
    // Must be the same Superset instance that issued the guest token.
    supersetDomain: supersetConfig.embedUrl || base,
  };
}

/**
 * Converts our generic role_dashboards.filters ([{ filter_by, values }]) into
 * Superset RLS clauses. dataset ids are optional — if omitted the clause is
 * applied at the dashboard level for every dataset.
 */
export function buildSupersetRls(
  filters: Array<{ filter_by: string; values: string[] | string }>,
): RlsRule[] {
  if (!Array.isArray(filters)) return [];

  return filters
    .filter((f) => f?.filter_by)
    .map((f) => {
      const values = Array.isArray(f.values) ? f.values : [f.values];
      const quoted = values
        .map((v) => `'${String(v).replace(/'/g, "''")}'`)
        .join(", ");
      return { clause: `${f.filter_by} IN (${quoted})` };
    });
}

/**
 * Fetches ALL dashboards from the Superset REST API.
 *
 * Superset's list endpoint defaults to page_size=20 (Flask-AppBuilder), which
 * is why only 20 dashboards came back before. We page through every result.
 */
export async function fetchSupersetDashboards(): Promise<any[]> {
  try {
    const supersetConfig = await resolveSupersetConfig();
    if (!supersetConfig.baseUrl) {
      console.log("[Superset Sync] Skipping: Superset URL is not configured.");
      return [];
    }

    const accessToken = await loginWithConfig(supersetConfig);

    // Prefer the UI session (sees every dashboard the user can see in the
    // browser); fall back to the API token.
    let listHeaders: Record<string, string> = {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    };
    try {
      const web = await getWebSession(supersetConfig);
      listHeaders = { Cookie: web.cookie, Referer: `${supersetConfig.baseUrl}/` };
    } catch (sessionErr: any) {
      console.warn(
        "[Superset Sync] Browser session unavailable; listing with the API token only:",
        sessionErr?.message || sessionErr,
      );
    }

    const PAGE_SIZE = 100;
    const MAX_PAGES = 50;
    const results: any[] = [];
    let reportedTotal = 0;

    for (let page = 0; page < MAX_PAGES; page += 1) {
      const query = encodeURIComponent(
        JSON.stringify({
          page,
          page_size: PAGE_SIZE,
          order_column: "changed_on",
          order_direction: "desc",
        }),
      );
      const response = await fetch(
        `${supersetConfig.baseUrl}/api/v1/dashboard/?q=${query}`,
        { headers: listHeaders },
      );
      if (!response.ok) {
        throw new Error(`API returned ${response.status}: ${await response.text()}`);
      }

      const data = await response.json();
      const pageRows = Array.isArray(data.result) ? data.result : [];
      reportedTotal = typeof data.count === "number" ? data.count : pageRows.length;
      results.push(...pageRows);

      if (pageRows.length === 0 || results.length >= reportedTotal) break;
    }

    console.log(`[Superset Sync] Found ${results.length} of ${reportedTotal} dashboards.`);

    const fetchEmbedData = async (d: any) => {
      try {
        const embedRes = await fetch(
          `${supersetConfig.baseUrl}/api/v1/dashboard/${d.id}/embedded`,
          { headers: listHeaders },
        );
        // embed_status: "enabled" (config exists) | "disabled" (404 = no config)
        // | "unknown" (could not check — callers must NOT overwrite stored values).
        if (embedRes.ok) {
          const embedData = await embedRes.json();
          d.embedded_uuid = embedData?.result?.uuid || null;
          d.allowed_domains = (embedData?.result?.allowed_domains || []).filter(Boolean);
          d.embed_status = "enabled";
        } else if (embedRes.status === 404) {
          d.embedded_uuid = null;
          d.allowed_domains = [];
          d.embed_status = "disabled";
        } else {
          console.warn(
            `[Superset Sync] Embedded config check for dashboard ${d.id} returned ${embedRes.status}`,
          );
          d.embedded_uuid = null;
          d.allowed_domains = [];
          d.embed_status = "unknown";
        }
      } catch (embedErr: any) {
        console.warn(
          `[Superset Sync] Failed to check embedded config for dashboard ${d.id}:`,
          embedErr.message,
        );
        d.embedded_uuid = null;
        d.allowed_domains = [];
        d.embed_status = "unknown";
      }
      return d;
    };

    return await Promise.all(results.map(fetchEmbedData));
  } catch (err: any) {
    console.error("[Superset Sync] ERROR:", err.message);
    throw new Error(`Superset sync failed: ${err.message}`);
  }
}

const sameDomainSet = (a: string[], b: string[]) => {
  const norm = (l: string[]) =>
    [...new Set((l || []).map((d) => toOrigin(d) || String(d || "").trim().toLowerCase()).filter(Boolean))].sort();
  const x = norm(a);
  const y = norm(b);
  return x.length === y.length && x.every((v, i) => v === y[i]);
};

/**
 * Admin "Embedded Settings" save: activates embedding when it is deactivated,
 * and sets the allowed domains (replaces the list) when it is already active.
 *
 * This is the ONLY place that ever turns embedding on — and only on an explicit
 * admin save with at least one domain. Opening a dashboard never does this.
 *
 * Superset: POST /api/v1/dashboard/{id}/embedded creates or updates the config
 * (same call Superset's own "Embed dashboard" dialog makes). After writing, the
 * config is read back and the domains verified, so a silent failure is never
 * reported as success.
 *
 * Returns success=false (does not throw) — callers MUST check `success`.
 */
export async function updateSupersetEmbeddedConfig(
  dashboardId: string,
  allowedDomains: string[],
): Promise<{
  success: boolean;
  message?: string;
  error?: string;
  uuid?: string | null;
  allowedDomains?: string[];
  activated?: boolean;
}> {
  try {
    const supersetConfig = await resolveSupersetConfig();
    if (!supersetConfig.baseUrl) {
      return { success: false, message: "Superset base URL not configured" };
    }

    // Superset treats an empty list as "any origin may embed" — never write one.
    const domains = Array.isArray(allowedDomains)
      ? [...new Set(allowedDomains.map((d) => String(d || "").trim()).filter(Boolean))]
      : [];
    if (domains.length === 0) {
      return {
        success: false,
        error: "Enter at least one allowed domain.",
      };
    }

    const base = supersetConfig.baseUrl;
    const embedUrl = `${base}/api/v1/dashboard/${encodeURIComponent(dashboardId)}/embedded`;

    const accessToken = await loginWithConfig(supersetConfig);
    const { csrfToken, cookie } = await getCsrfToken(accessToken, supersetConfig);
    const jwtRead: Record<string, string> = { Authorization: `Bearer ${accessToken}` };
    const jwtWrite: Record<string, string> = {
      ...jwtRead,
      "Content-Type": "application/json",
      "X-CSRFToken": csrfToken,
      Referer: `${base}/`,
      ...(cookie ? { Cookie: cookie } : {}),
    };

    // UI session fallback (sees dashboards the API token sometimes cannot).
    let web: { cookie: string; csrfToken: string } | null | undefined;
    const session = async () => {
      if (web === undefined) web = await getWebSession(supersetConfig).catch(() => null);
      return web;
    };

    const send = async (method: string, body?: string): Promise<Response> => {
      const first = await fetch(embedUrl, {
        method,
        headers: method === "GET" ? jwtRead : jwtWrite,
        ...(body ? { body } : {}),
      });
      if (first.ok) return first;
      const s = await session();
      if (!s) return first;
      const headers: Record<string, string> = { Cookie: s.cookie, Referer: `${base}/` };
      if (method !== "GET") {
        headers["Content-Type"] = "application/json";
        headers["X-CSRFToken"] = s.csrfToken;
      }
      const second = await fetch(embedUrl, { method, headers, ...(body ? { body } : {}) });
      // Keep the more informative failure when both fail.
      return second.ok || first.status === 404 ? second : first;
    };

    // 1. Current state — is embedding active?
    const before = await send("GET");
    const wasActive = before.ok;
    if (!before.ok && before.status !== 404) {
      throw new Error(`Could not read embed settings (${before.status}).`);
    }

    // 2. Activate (if inactive) / update domains (if active).
    const writeBody = JSON.stringify({ allowed_domains: domains });
    let write = await send("POST", writeBody);
    if (!write.ok && wasActive) {
      // Older Superset versions only accept PUT for an existing config.
      write = await send("PUT", writeBody);
    }
    if (!write.ok) {
      if (write.status === 404) {
        throw new Error(
          `Dashboard ${dashboardId} was not found, or embedding is disabled in Superset.`,
        );
      }
      if (write.status === 401 || write.status === 403) {
        throw new Error(
          `Superset refused the embed update (${write.status}). The BI account needs embed permission.`,
        );
      }
      throw new Error(`Superset rejected the embed update (${write.status}).`);
    }

    // 3. Verify what Superset actually stored.
    const after = await send("GET");
    if (!after.ok) {
      throw new Error(`Embed settings were saved but could not be confirmed (${after.status}).`);
    }
    const stored = (await after.json().catch(() => null))?.result || {};
    const storedDomains: string[] = Array.isArray(stored.allowed_domains)
      ? stored.allowed_domains.filter(Boolean)
      : [];
    if (!stored.uuid || !sameDomainSet(storedDomains, domains)) {
      throw new Error(
        `Superset did not save the requested domains.`,
      );
    }

    console.log(
      `[Superset Client] Embedding ${wasActive ? "updated" : "ACTIVATED"} for dashboard ${dashboardId} ` +
        `→ uuid ${stored.uuid}, domains [${storedDomains.join(", ")}]`,
    );
    return {
      success: true,
      uuid: stored.uuid,
      allowedDomains: storedDomains,
      activated: !wasActive,
    };
  } catch (err: any) {
    console.error("[Superset Client] Error updating embedded config:", err.message);
    return { success: false, error: err.message };
  }
}
