import { getBiConfig } from "./bi-env-config";

type RlsRule = { clause: string; dataset?: number };

type SupersetConfig = {
  baseUrl: string;
  embedUrl: string;
  username: string;
  password: string;
  provider: string;
  fromWorkspace?: boolean;
};

/**
 * Logs into Superset with the service account configured via workspace BI_TOOLS
 * (falling back to env when workspace credentials fail) and returns an access
 * token. This NEVER runs in the browser.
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
  baseUrl: string;
} | null = null;

const configCacheKey = (cfg: SupersetConfig) =>
  `${cfg.baseUrl}|${cfg.username}`;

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
      "Superset URL is not configured. Set it in Report Settings → BI Configuration.",
    );
  }
  if (!supersetConfig.username || !supersetConfig.password) {
    throw new Error(
      "Superset username/password are not configured. Set them in Report Settings → BI Configuration.",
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
      throw new Error(
        "Invalid Superset username or password in Report Settings → BI Configuration.",
      );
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

  cachedAccessToken = {
    token: data.access_token,
    expiresAt: Date.now() + 10 * 60 * 1000,
    cacheKey,
  };

  return data.access_token;
}

/**
 * Prefer workspace BI_TOOLS when that workspace configured a Superset URL.
 * Do NOT silently fall back to env Superset in that case — env and workspace
 * often point at different instances (stale embed UUIDs / EmbeddedDashboard not found).
 * Env is only used when the workspace has no SUPERSET_URL (or workspaceId is null).
 */
export async function resolveSupersetConfig(
  workspaceId?: number | null,
): Promise<SupersetConfig> {
  const primary = (await getBiConfig(workspaceId)).superset;

  console.log(
    `[Superset Client] Using Superset ${primary.baseUrl || '(unset)'} ` +
      `(source=${primary.fromWorkspace ? 'workspace-BI_TOOLS' : 'env-or-partial'}, workspaceId=${workspaceId ?? 'null'})`,
  );

  try {
    await loginWithConfig(primary);
    return primary;
  } catch (primaryErr: any) {
    // Workspace explicitly configured a different Superset — fail clearly.
    if (primary.fromWorkspace) {
      throw new Error(
        `Cannot authenticate to workspace Superset at ${primary.baseUrl}. ` +
          `Fix username/password under Report Settings → BI Configuration. ` +
          `Env Superset will not be used while a workspace SUPERSET_URL is set ` +
          `(avoids mixing two Superset instances). ` +
          `(${primaryErr?.message || 'auth failed'})`,
      );
    }

    if (workspaceId == null) throw primaryErr;

    const fallback = (await getBiConfig(null)).superset;
    const sameTarget =
      fallback.baseUrl === primary.baseUrl &&
      fallback.username === primary.username &&
      fallback.password === primary.password;
    if (
      sameTarget ||
      !fallback.baseUrl ||
      !fallback.username ||
      !fallback.password
    ) {
      throw primaryErr;
    }

    console.warn(
      `[Superset Client] Workspace has no dedicated SUPERSET_URL; ` +
        `auth to ${primary.baseUrl || '(empty)'} failed. Falling back to env Superset (${fallback.baseUrl}).`,
      primaryErr?.message,
    );
    await loginWithConfig(fallback);
    return fallback;
  }
}

export async function getAccessToken(
  workspaceId?: number | null,
): Promise<string> {
  const cfg = await resolveSupersetConfig(workspaceId);
  return loginWithConfig(cfg);
}

export async function testSupersetConnectionRaw(
  url?: string,
  username?: string,
  password?: string,
  workspaceId?: number | null,
): Promise<boolean> {
  const { superset: supersetConfig } = await getBiConfig(workspaceId);
  const testUrl = url || supersetConfig.baseUrl;
  const testUsername = username || supersetConfig.username;
  const testPassword = password || supersetConfig.password;
  const testProvider = supersetConfig.provider || "db";

  console.log(`[Superset Test Connection] Initiating test connection...`);
  console.log(`[Superset Test Connection] Base URL: ${testUrl}`);
  console.log(`[Superset Test Connection] Username: ${testUsername}`);
  console.log(`[Superset Test Connection] Provider: ${testProvider}`);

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
    console.error(
      `[Superset Test Connection] Fetch connection error to ${testUrl}:`,
      e,
    );
    throw new Error("Connection failed. Please check the URL.");
  }

  console.log(
    `[Superset Test Connection] Received HTTP response status: ${response.status} ${response.statusText}`,
  );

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

  const data = await response.json().catch((jsonErr) => {
    console.error(
      `[Superset Test Connection] Failed to parse JSON response:`,
      jsonErr,
    );
    throw new Error("Invalid response from Superset. Please check the URL.");
  });

  if (!data.access_token) {
    console.error(
      `[Superset Test Connection] Access token missing in JSON response:`,
      JSON.stringify(data),
    );
    throw new Error(
      "Invalid response from Superset. Please check the URL and credentials.",
    );
  }

  console.log(
    `[Superset Test Connection] Successfully authenticated to Superset!`,
  );
  return true;
}

async function getCsrfToken(
  accessToken: string,
  supersetConfig: SupersetConfig,
): Promise<{ csrfToken: string; cookie: string }> {
  if (
    cachedCsrfToken &&
    cachedCsrfToken.expiresAt > Date.now() &&
    cachedCsrfToken.baseUrl === supersetConfig.baseUrl
  ) {
    return cachedCsrfToken;
  }

  const response = await fetch(
    `${supersetConfig.baseUrl}/api/v1/security/csrf_token/`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );

  if (!response.ok) {
    throw new Error(`Superset CSRF token fetch failed: ${response.status}`);
  }

  const data = await response.json();
  const cookie = response.headers.get("set-cookie") || "";

  cachedCsrfToken = {
    csrfToken: data.result,
    cookie,
    expiresAt: Date.now() + 10 * 60 * 1000,
    baseUrl: supersetConfig.baseUrl,
  };

  return { csrfToken: data.result, cookie };
}

/**
 * Requests a short-lived guest token scoped to a single dashboard, optionally
 * with row-level-security rules, so the embedded iframe on the frontend never
 * sees the admin/service-account credentials.
 *
 * @param dashboardUuid  - Catalog embed UUID, numeric Superset ID, or slug.
 * @param rlsRules       - Optional Row Level Security rules.
 * @param preferredNumericId - Superset numeric dashboard id/slug (preferred over catalog UUID).
 * @param workspaceId    - Workspace BI_TOOLS context.
 * @param dashboardTitle - Optional title used to rematch when numeric ids are stale.
 */
export async function getSupersetGuestToken(
  dashboardUuid: string,
  rlsRules: RlsRule[] = [],
  preferredNumericId?: string,
  workspaceId?: number | null,
  dashboardTitle?: string,
): Promise<{
  token: string;
  uuid: string;
  supersetDomain: string;
  resolvedNumericId?: string;
}> {
  const supersetConfig = await resolveSupersetConfig(workspaceId);
  const accessToken = await loginWithConfig(supersetConfig);
  const { csrfToken, cookie } = await getCsrfToken(accessToken, supersetConfig);

  const uuidRe =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const isUuid = (v: string) => uuidRe.test(String(v || ""));

  const authHeaders: Record<string, string> = {
    Authorization: `Bearer ${accessToken}`,
  };
  const writeHeaders: Record<string, string> = {
    ...authHeaders,
    "Content-Type": "application/json",
    "X-CSRFToken": csrfToken,
    Referer: `${supersetConfig.baseUrl}/`,
    ...(cookie ? { Cookie: cookie } : {}),
  };

  /**
   * Resolve a Superset ID/slug to the live EmbeddedDashboard UUID.
   * Never trust catalog UUIDs alone — they go stale across Superset rebuilds.
   * forceRecreate: DELETE + POST to mint a new EmbeddedDashboard row.
   */
  const resolveEmbeddedUuid = async (
    identifier: string,
    forceRecreate = false,
  ): Promise<string | null> => {
    const dashRes = await fetch(
      `${supersetConfig.baseUrl}/api/v1/dashboard/${encodeURIComponent(identifier)}`,
      { headers: authHeaders },
    );
    if (dashRes.status === 404) {
      throw new Error(
        `Superset dashboard "${identifier}" was not found on ${supersetConfig.baseUrl}. ` +
          `Re-sync reports from Admin, or verify Report Settings → BI Configuration points at the correct Superset.`,
      );
    }
    if (!dashRes.ok) {
      const body = await dashRes.text().catch(() => "");
      console.error(
        `[Superset Guest Token] Dashboard lookup for "${identifier}" failed: ${dashRes.status} ${body}`,
      );
    }

    let existingDomains: string[] = [];
    const embedGetRes = await fetch(
      `${supersetConfig.baseUrl}/api/v1/dashboard/${encodeURIComponent(identifier)}/embedded`,
      { headers: authHeaders },
    );
    if (embedGetRes.ok) {
      const embedData = await embedGetRes.json().catch(() => null);
      existingDomains = Array.isArray(embedData?.result?.allowed_domains)
        ? embedData.result.allowed_domains
        : [];
      if (!forceRecreate && embedData?.result?.uuid) {
        return embedData.result.uuid;
      }
    }

    if (forceRecreate) {
      console.warn(
        `[Superset Guest Token] Recreating embedded config for "${identifier}" (preserving ${existingDomains.length} domain(s))...`,
      );
      await fetch(
        `${supersetConfig.baseUrl}/api/v1/dashboard/${encodeURIComponent(identifier)}/embedded`,
        { method: "DELETE", headers: writeHeaders },
      ).catch(() => null);
    } else {
      console.warn(
        `[Superset Guest Token] Embedding not enabled for "${identifier}". Enabling...`,
      );
    }

    // Keep existing domains when recreating; empty = any origin (Superset semantics).
    const enableBody = JSON.stringify({ allowed_domains: existingDomains });

    let enableRes = await fetch(
      `${supersetConfig.baseUrl}/api/v1/dashboard/${encodeURIComponent(identifier)}/embedded`,
      { method: "POST", headers: writeHeaders, body: enableBody },
    );

    if (!enableRes.ok) {
      const postBody = await enableRes.text().catch(() => "");
      console.warn(
        `[Superset Guest Token] POST enable failed for "${identifier}": ${enableRes.status} ${postBody}. Trying PUT...`,
      );
      enableRes = await fetch(
        `${supersetConfig.baseUrl}/api/v1/dashboard/${encodeURIComponent(identifier)}/embedded`,
        { method: "PUT", headers: writeHeaders, body: enableBody },
      );
    }

    if (!enableRes.ok) {
      const errBody = await enableRes.text().catch(() => "");
      console.error(
        `[Superset Guest Token] Failed to enable embedding for "${identifier}": ${enableRes.status} ${errBody}`,
      );
      if (enableRes.status === 404) {
        throw new Error(
          `Could not enable embedding for dashboard "${identifier}" (HTTP 404). ` +
            `Ensure FEATURE_FLAGS['EMBEDDED_SUPERSET']=True in Superset, the service account can set embedded config, ` +
            `or enable it manually in Superset → Dashboard → Embed.`,
        );
      }
      if (enableRes.status === 401 || enableRes.status === 403) {
        throw new Error(
          `Superset denied enabling embedding for dashboard "${identifier}" (${enableRes.status}). ` +
            `Grant the BI service account permission to set embedded dashboard configuration.`,
        );
      }
      return null;
    }

    const enableData = await enableRes.json().catch(() => null);
    if (enableData?.result?.uuid) return enableData.result.uuid;

    // Some Superset versions omit uuid on POST — re-GET.
    const refreshRes = await fetch(
      `${supersetConfig.baseUrl}/api/v1/dashboard/${encodeURIComponent(identifier)}/embedded`,
      { headers: authHeaders },
    );
    if (refreshRes.ok) {
      const refreshData = await refreshRes.json().catch(() => null);
      return refreshData?.result?.uuid || null;
    }
    return null;
  };

  /** When catalog numeric ids are stale, rematch by title or dashboard UUID on live Superset. */
  const rematchLiveDashboardId = async (): Promise<string | null> => {
    const listRes = await fetch(
      `${supersetConfig.baseUrl}/api/v1/dashboard/?q=${encodeURIComponent(
        JSON.stringify({
          order_column: "changed_on",
          order_direction: "desc",
          page: 0,
          page_size: 1000,
        }),
      )}`,
      { headers: authHeaders },
    );
    if (!listRes.ok) {
      const body = await listRes.text().catch(() => "");
      console.warn(
        `[Superset Guest Token] Live dashboard list failed: ${listRes.status} ${body}`,
      );
      return null;
    }
    const listData = await listRes.json().catch(() => null);
    const rows: any[] = listData?.result || [];
    const titleNorm = String(dashboardTitle || "")
      .trim()
      .toLowerCase();
    const catalogUuid = isUuid(dashboardUuid)
      ? String(dashboardUuid).toLowerCase()
      : "";

    let match =
      (catalogUuid &&
        rows.find((r) => String(r?.uuid || "").toLowerCase() === catalogUuid)) ||
      null;
    if (!match && titleNorm) {
      const exact = rows.filter(
        (r) =>
          String(r?.dashboard_title || "")
            .trim()
            .toLowerCase() === titleNorm,
      );
      match = exact.length === 1 ? exact[0] : null;
    }
    if (!match?.id) return null;
    console.log(
      `[Superset Guest Token] Rematched "${dashboardTitle || catalogUuid}" → live id "${match.id}"`,
    );
    return String(match.id);
  };

  // Prefer numeric Superset id/slug, then catalog UUID (numeric ids change across rebuilds).
  const resolveCandidates = [
    preferredNumericId,
    dashboardUuid,
  ].filter((v, i, arr): v is string =>
    Boolean(v && String(v).trim() && arr.indexOf(v) === i),
  );

  let targetUuid: string | null = null;
  let resolveVia: string | null = null;
  let resolvedNumericId: string | undefined;
  let lastResolveErr: Error | null = null;
  let allCandidatesMissing = resolveCandidates.length > 0;

  for (const candidate of resolveCandidates) {
    try {
      const resolved = await resolveEmbeddedUuid(candidate, false);
      if (resolved) {
        targetUuid = resolved;
        resolveVia = candidate;
        if (!isUuid(candidate)) resolvedNumericId = candidate;
        allCandidatesMissing = false;
        break;
      }
      allCandidatesMissing = false;
    } catch (e: any) {
      lastResolveErr = e instanceof Error ? e : new Error(String(e?.message || e));
      const missing = /was not found/i.test(lastResolveErr.message);
      if (!missing) allCandidatesMissing = false;
      console.warn(
        `[Superset Guest Token] Resolve via "${candidate}" failed: ${lastResolveErr.message}`,
      );
    }
  }

  // Stale numeric ids (common after Superset rebuild / wrong instance sync).
  if (!targetUuid && (dashboardTitle || isUuid(dashboardUuid))) {
    try {
      const liveId = await rematchLiveDashboardId();
      if (liveId) {
        const resolved = await resolveEmbeddedUuid(liveId, false);
        if (resolved) {
          targetUuid = resolved;
          resolveVia = liveId;
          resolvedNumericId = liveId;
          allCandidatesMissing = false;
        }
      }
    } catch (e: any) {
      lastResolveErr = e instanceof Error ? e : new Error(String(e?.message || e));
      console.warn(
        `[Superset Guest Token] Title/UUID rematch failed: ${lastResolveErr.message}`,
      );
    }
  }

  // Last resort: try catalog UUID directly as guest-token resource id.
  if (!targetUuid && isUuid(dashboardUuid)) {
    targetUuid = dashboardUuid;
    resolveVia = null;
    allCandidatesMissing = false;
  }

  if (!targetUuid) {
    if (allCandidatesMissing && lastResolveErr) {
      throw new Error(
        `${lastResolveErr.message} ` +
          `This usually means the report catalog was synced from a different Superset. ` +
          `Open Assign → Sync Catalog against ${supersetConfig.baseUrl}, then retry.`,
      );
    }
    throw (
      lastResolveErr ||
      new Error(
        `This dashboard does not have embedding enabled in Superset. Enable Embed in Superset → Dashboard settings, then retry.`,
      )
    );
  }

  console.log(
    `[Superset Guest Token] Using embed UUID "${targetUuid}"` +
      (resolveVia ? ` (resolved via "${resolveVia}")` : " (from catalog)"),
  );

  const makeGuestTokenRequest = (uuid: string) =>
    fetch(`${supersetConfig.baseUrl}/api/v1/security/guest_token/`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
        "X-CSRFToken": csrfToken,
        Referer: `${supersetConfig.baseUrl}/`,
        ...(cookie ? { Cookie: cookie } : {}),
      },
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
  let guestErrorBody = "";
  if (!response.ok) {
    guestErrorBody = await response.text().catch(() => "");
  }

  const embeddedNotFound =
    !response.ok &&
    response.status === 400 &&
    /EmbeddedDashboard not found/i.test(guestErrorBody);

  if (embeddedNotFound) {
    let recoveryId =
      resolveCandidates.find((c) => !isUuid(c)) ||
      (resolveVia && !isUuid(String(resolveVia)) ? resolveVia : null);
    if (!recoveryId) {
      recoveryId = await rematchLiveDashboardId().catch(() => null);
    }
    console.warn(
      `[Superset Guest Token] UUID "${targetUuid}" rejected (400 EmbeddedDashboard not found). ` +
        `Recovery id: ${recoveryId || "(none)"}`,
    );

    if (recoveryId) {
      try {
        const freshUuid = await resolveEmbeddedUuid(String(recoveryId), true);
        if (freshUuid) {
          console.log(
            `[Superset Guest Token] Recreated embed UUID "${freshUuid}" via "${recoveryId}" — retrying guest_token.`,
          );
          targetUuid = freshUuid;
          if (!isUuid(String(recoveryId))) {
            resolvedNumericId = String(recoveryId);
          }
          response = await makeGuestTokenRequest(targetUuid);
          guestErrorBody = response.ok
            ? ""
            : await response.text().catch(() => "");
        }
      } catch (fallbackErr: any) {
        console.warn(
          `[Superset Guest Token] Recovery failed: ${fallbackErr.message}`,
        );
      }
    } else {
      console.warn(
        `[Superset Guest Token] No numeric slug/id available to recover stale embed UUID "${targetUuid}". ` +
          `Re-sync catalog so slug stores the Superset dashboard id.`,
      );
    }
  } else if (
    !response.ok &&
    response.status === 400 &&
    resolveCandidates.length > 0
  ) {
    const fallback = resolveCandidates[0];
    console.warn(
      `[Superset Guest Token] UUID "${targetUuid}" not found (400). Attempting resolve via "${fallback}"...`,
    );
    try {
      const freshUuid = await resolveEmbeddedUuid(fallback, false);
      if (freshUuid && freshUuid !== targetUuid) {
        targetUuid = freshUuid;
        response = await makeGuestTokenRequest(targetUuid);
        guestErrorBody = response.ok
          ? ""
          : await response.text().catch(() => "");
      }
    } catch (fallbackErr: any) {
      console.warn(
        `[Superset Guest Token] Fallback lookup also failed: ${fallbackErr.message}`,
      );
    }
  }

  if (!response.ok) {
    throw new Error(
      `Superset guest token request failed: ${response.status} ${guestErrorBody}`,
    );
  }

  const data = await response.json();
  if (!data.token) {
    throw new Error("Guest token missing in Superset response.");
  }

  return {
    token: data.token,
    uuid: targetUuid,
    resolvedNumericId,
    // Must match the instance that issued the guest token (env fallback included)
    supersetDomain: supersetConfig.embedUrl || supersetConfig.baseUrl,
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
 * Fetches all available dashboards from the Superset REST API.
 */
export async function fetchSupersetDashboards(workspaceId?: number | null): Promise<any[]> {
  console.log("[Superset Sync] Authenticating to fetch dashboards...");
  try {
    const supersetConfig = await resolveSupersetConfig(workspaceId);
    if (!supersetConfig.baseUrl) {
      console.log(
        "[Superset Sync] Skipping: SUPERSET_BASE_URL is not configured.",
      );
      return [];
    }

    const accessToken = await loginWithConfig(supersetConfig);
    console.log(
      "[Superset Sync] Authentication successful, fetching dashboard list...",
    );

    const response = await fetch(
      `${supersetConfig.baseUrl}/api/v1/dashboard/`,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
      },
    );

    if (!response.ok) {
      throw new Error(
        `API returned ${response.status}: ${await response.text()}`,
      );
    }

    const data = await response.json();
    const results = data.result || [];
    console.log(
      `[Superset Sync] Found ${results.length} total dashboards. Checking for embedded configurations...`,
    );

    const fetchEmbedData = async (d: any) => {
      try {
        let embedRes = await fetch(
          `${supersetConfig.baseUrl}/api/v1/dashboard/${d.id}/embedded`,
          {
            headers: {
              Authorization: `Bearer ${accessToken}`,
              "Content-Type": "application/json",
            },
          },
        );

        if (embedRes.ok) {
          const embedData = await embedRes.json();
          if (embedData.result && embedData.result.uuid) {
            d.embedded_uuid = embedData.result.uuid;
            d.allowed_domains = embedData.result.allowed_domains || [];
           // console.log(`[Superset Sync] Dashboard ${d.id}: Embedding is ENABLED (UUID: ${d.embedded_uuid})`);
          } else {
            d.embedded_uuid = null;
            d.allowed_domains = [];
            console.log(`[Superset Sync] Dashboard ${d.id}: Embedding is DISABLED`);
          }
        } else {
          d.embedded_uuid = null;
          d.allowed_domains = [];
          console.log(`[Superset Sync] Dashboard ${d.id}: Embedding is DISABLED (API returned ${embedRes.status})`);
        }
      } catch (embedErr: any) {
        console.warn(
          `[Superset Sync] Failed to check embedded config for dashboard ${d.id}:`,
          embedErr.message,
        );
        d.embedded_uuid = null;
        d.allowed_domains = [];
      }
      return d;
    };

    const embeddedDashboards = await Promise.all(results.map(fetchEmbedData));

    console.log(
      `[Superset Sync] Successfully fetched ${embeddedDashboards.length} dashboards.`,
    );
    return embeddedDashboards;
  } catch (err: any) {
    console.error("[Superset Sync] ERROR:", err.message);
    throw new Error(`Superset sync failed: ${err.message}`);
  }
}

export async function updateSupersetEmbeddedConfig(
  dashboardId: string,
  allowedDomains: string[],
  workspaceId?: number | null,
): Promise<{
  success: boolean;
  message?: string;
  error?: string;
  uuid?: string | null;
}> {
  try {
    const supersetConfig = await resolveSupersetConfig(workspaceId);
    if (!supersetConfig.baseUrl) {
      console.warn(
        "[Superset Client] Skipping embedded config update: base URL not configured.",
      );
      return { success: false, message: "Superset base URL not configured" };
    }

    const accessToken = await loginWithConfig(supersetConfig);
    const { csrfToken, cookie } = await getCsrfToken(
      accessToken,
      supersetConfig,
    );

    // Empty list = allow any origin (Superset embed semantics).
    const domains =
      Array.isArray(allowedDomains) && allowedDomains.length > 0
        ? allowedDomains
        : [];

    let method = "POST";
    const getRes = await fetch(
      `${supersetConfig.baseUrl}/api/v1/dashboard/${encodeURIComponent(dashboardId)}/embedded`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    );

    if (getRes.ok) {
      method = "PUT";
    }

    const response = await fetch(
      `${supersetConfig.baseUrl}/api/v1/dashboard/${encodeURIComponent(dashboardId)}/embedded`,
      {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
          "X-CSRFToken": csrfToken,
          Referer: `${supersetConfig.baseUrl}/`,
          ...(cookie ? { Cookie: cookie } : {}),
        },
        body: JSON.stringify({ allowed_domains: domains }),
      },
    );

    if (!response.ok) {
      const errBody = await response.text().catch(() => "");
      console.warn(
        `[Superset Client] Embedded config update returned status ${response.status}: ${errBody}`,
      );
      throw new Error(`Superset API rejected embedded config: ${errBody || response.statusText}`);
    }

    let uuid: string | null = null;
    const body = await response.json().catch(() => null);
    uuid = body?.result?.uuid || null;
    if (!uuid) {
      const refreshRes = await fetch(
        `${supersetConfig.baseUrl}/api/v1/dashboard/${encodeURIComponent(dashboardId)}/embedded`,
        { headers: { Authorization: `Bearer ${accessToken}` } },
      );
      if (refreshRes.ok) {
        const refreshData = await refreshRes.json().catch(() => null);
        uuid = refreshData?.result?.uuid || null;
      }
    }

    return { success: true, uuid };
  } catch (err: any) {
    console.error(
      "[Superset Client] Error updating embedded config:",
      err.message,
    );
    return { success: false, error: err.message };
  }
}
