import { getBiConfig } from "./bi-env-config";

/**
 * Builds a kiosk-mode Grafana embed URL server-side, from env configuration,
 * so the Grafana host/org id is never hardcoded in the frontend bundle.
 *
 * `filters` (role_dashboards.filters) are translated into Grafana template
 * variables using the `var-<name>` query convention.
 */
export async function buildGrafanaEmbedUrl(
  dashboardUid: string,
  slug: string | null | undefined,
  filters: Array<{ filter_by: string; values: string[] | string }> = [],
): Promise<string> {
  const { grafana: grafanaConfig } = await getBiConfig();
  const base = grafanaConfig.embedUrl.replace(/\/$/, "");
  const path = slug ? `/d/${dashboardUid}/${slug}` : `/d/${dashboardUid}`;

  const params = new URLSearchParams({
    orgId: grafanaConfig.orgId,
    from: "now-6h",
    to: "now",
    timezone: "browser",
  });

  filters
    .filter((f) => f?.filter_by)
    .forEach((f) => {
      const values = Array.isArray(f.values) ? f.values : [f.values];
      values.forEach((v) => params.append(`var-${f.filter_by}`, String(v)));
    });

  return `${base}${path}?${params.toString()}&kiosk`;
}

/**
 * Fetches all available dashboards from the Grafana REST API.
 */
export async function fetchGrafanaDashboards(): Promise<any[]> {
  console.log("[Grafana Sync] Authenticating to fetch dashboards...");
  try {
    const { grafana: grafanaConfig } = await getBiConfig();
    if (!grafanaConfig.baseUrl) {
      console.log(
        "[Grafana Sync] Skipping: GRAFANA_BASE_URL is not configured.",
      );
      return [];
    }

    const auth = Buffer.from(
      `${grafanaConfig.username}:${grafanaConfig.password}`,
    ).toString("base64");

    const response = await fetch(
      `${grafanaConfig.baseUrl}/api/search?type=dash-db`,
      {
        headers: {
          Authorization: `Basic ${auth}`,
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
    console.log(
      `[Grafana Sync] Successfully fetched ${data?.length || 0} dashboards.`,
    );

    return data || [];
  } catch (err: any) {
    console.error("[Grafana Sync] ERROR:", err.message);
    throw new Error(`Grafana sync failed: ${err.message}`);
  }
}

export async function testGrafanaConnectionRaw(
  url?: string,
  username?: string,
  password?: string,
): Promise<boolean> {
  const { grafana: grafanaConfig } = await getBiConfig();
  const testUrl = url || grafanaConfig.baseUrl;
  const testUsername = username || grafanaConfig.username;
  const testPassword = password || grafanaConfig.password;

  if (!testUrl) {
    throw new Error("Grafana URL is not configured.");
  }

  const auth = Buffer.from(`${testUsername}:${testPassword}`).toString(
    "base64",
  );

  let response;
  try {
    response = await fetch(`${testUrl}/api/user`, {
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/json",
      },
    });
  } catch (e) {
    throw new Error("Connection failed. Please check the URL.");
  }

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new Error("Invalid username or password.");
    }
    throw new Error(
      `Grafana connection failed: ${response.status} ${await response.text()}`,
    );
  }

  // Verify it's actually Grafana by attempting to parse the JSON
  const data = await response.json().catch(() => {
    throw new Error("Invalid response from Grafana. Please check the URL.");
  });

  // We expect an object with the user details (e.g., id, email, login)
  if (!data || !data.login) {
    throw new Error(
      "Invalid response from Grafana. Please check the URL and credentials.",
    );
  }

  return true;
}
