import { getBiConfig } from './bi-env-config';

function grafanaAuthHeaders(grafanaConfig: {
  username: string;
  password: string;
  apiKey: string;
}) {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (grafanaConfig.apiKey) {
    headers.Authorization = `Bearer ${grafanaConfig.apiKey}`;
  } else {
    const auth = Buffer.from(
      `${grafanaConfig.username}:${grafanaConfig.password}`,
    ).toString('base64');
    headers.Authorization = `Basic ${auth}`;
  }
  return headers;
}

/**
 * Builds a kiosk-mode Grafana embed URL. Filters become var-<name> query params.
 */
export async function buildGrafanaEmbedUrl(
  dashboardUid: string,
  slug: string | null | undefined,
  filters: Array<{ filter_by: string; values: string[] | string }> = [],
  workspaceId?: number | null,
): Promise<string> {
  const { grafana: grafanaConfig } = await getBiConfig(workspaceId);
  const base = grafanaConfig.embedUrl.replace(/\/$/, '');
  const path = slug ? `/d/${dashboardUid}/${slug}` : `/d/${dashboardUid}`;

  const params = new URLSearchParams({
    orgId: grafanaConfig.orgId,
    from: 'now-6h',
    to: 'now',
    timezone: 'browser',
  });

  filters
    .filter((f) => f?.filter_by)
    .forEach((f) => {
      const values = Array.isArray(f.values) ? f.values : [f.values];
      values.forEach((v) => params.append(`var-${f.filter_by}`, String(v)));
    });

  return `${base}${path}?${params.toString()}&kiosk`;
}

export async function fetchGrafanaDashboards(
  workspaceId?: number | null,
): Promise<any[]> {
  const { grafana: grafanaConfig } = await getBiConfig(workspaceId);
  if (!grafanaConfig.baseUrl) {
    return [];
  }

  const response = await fetch(
    `${grafanaConfig.baseUrl}/api/search?type=dash-db`,
    { headers: grafanaAuthHeaders(grafanaConfig) },
  );

  if (!response.ok) {
    throw new Error(
      `Grafana API returned ${response.status}: ${await response.text()}`,
    );
  }

  const data = await response.json();
  return data || [];
}

export async function testGrafanaConnectionRaw(
  url?: string,
  username?: string,
  password?: string,
  workspaceId?: number | null,
): Promise<boolean> {
  const { grafana: grafanaConfig } = await getBiConfig(workspaceId);
  const testUrl = url || grafanaConfig.baseUrl;
  const testUsername = username || grafanaConfig.username;
  const testPassword = password || grafanaConfig.password;

  if (!testUrl) {
    throw new Error('Grafana URL is not configured.');
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (!username && !password && grafanaConfig.apiKey) {
    headers.Authorization = `Bearer ${grafanaConfig.apiKey}`;
  } else {
    headers.Authorization = `Basic ${Buffer.from(
      `${testUsername}:${testPassword}`,
    ).toString('base64')}`;
  }

  let response;
  try {
    response = await fetch(`${testUrl.replace(/\/$/, '')}/api/user`, {
      headers,
    });
  } catch {
    throw new Error('Connection failed. Please check the URL.');
  }

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new Error('Invalid username or password.');
    }
    throw new Error(
      `Grafana connection failed: ${response.status} ${await response.text()}`,
    );
  }

  const data = await response.json().catch(() => {
    throw new Error('Invalid response from Grafana. Please check the URL.');
  });

  if (!data || !data.login) {
    throw new Error(
      'Invalid response from Grafana. Please check the URL and credentials.',
    );
  }

  return true;
}
