import models from '../../models';

type BiConfigRow = Record<string, string>;

const stripSlash = (url: string) => String(url || '').replace(/\/$/, '');

/**
 * Superset / Grafana connection settings for a workspace.
 * Reads general_settings type BI_TOOLS (config JSON).
 *
 * Important: when a workspace has SUPERSET_URL in BI_TOOLS, we use ONLY that
 * workspace's Superset fields (no env username/password mix). Mixing env +
 * workspace across two Superset instances causes "EmbeddedDashboard not found".
 * Env is used only when the workspace has no SUPERSET_URL (or no workspaceId).
 */
export const getBiConfig = async (workspaceId?: number | null) => {
  let config: BiConfigRow = {};
  try {
    if (workspaceId != null && !Number.isNaN(Number(workspaceId))) {
      const row = await models.general_setting.findOne({
        where: {
          type: 'BI_TOOLS',
          workspace_id: Number(workspaceId),
        },
        order: [['updated_at', 'DESC']],
      });
      if (row?.config) {
        const parsed =
          typeof row.config === 'string' ? JSON.parse(row.config) : row.config;
        if (parsed && typeof parsed === 'object') {
          config = parsed;
        }
      }
    }
  } catch {
    // DB may not be ready
  }

  const getVal = (field: string) =>
    config[field] != null && String(config[field]).trim() !== ''
      ? String(config[field]).trim()
      : '';

  const workspaceSupersetUrl = getVal('SUPERSET_URL');
  const useWorkspaceSupersetOnly = Boolean(workspaceSupersetUrl);

  const envSupersetUrl =
    process.env.SUPERSET_URL || process.env.SUPERSET_BASE_URL || '';

  const supersetUrl = useWorkspaceSupersetOnly
    ? workspaceSupersetUrl
    : workspaceSupersetUrl || envSupersetUrl;

  const grafanaUrl =
    getVal('GRAFANA_URL') ||
    process.env.GRAFANA_URL ||
    process.env.GRAFANA_BASE_URL ||
    '';

  const pick = (workspaceField: string, ...envKeys: string[]) => {
    const fromWs = getVal(workspaceField);
    if (useWorkspaceSupersetOnly) {
      // Do not mix env credentials into a workspace-configured Superset host.
      return fromWs;
    }
    if (fromWs) return fromWs;
    for (const key of envKeys) {
      const v = process.env[key];
      if (v != null && String(v).trim() !== '') return String(v).trim();
    }
    return '';
  };

  const superset = {
    baseUrl: stripSlash(supersetUrl),
    embedUrl: stripSlash(
      useWorkspaceSupersetOnly
        ? getVal('SUPERSET_EMBED_URL') || workspaceSupersetUrl
        : getVal('SUPERSET_EMBED_URL') ||
            process.env.SUPERSET_EMBED_URL ||
            process.env.VITE_SUPERSET_SDK_DOMAIN ||
            supersetUrl,
    ),
    username: pick('SUPERSET_USERNAME', 'SUPERSET_USERNAME'),
    password: pick('SUPERSET_PASSWORD', 'SUPERSET_PASSWORD'),
    provider:
      pick('SUPERSET_PROVIDER', 'SUPERSET_PROVIDER') || 'db',
    /** True when URL came from workspace BI_TOOLS (not env). */
    fromWorkspace: useWorkspaceSupersetOnly,
  };

  const grafana = {
    baseUrl: stripSlash(grafanaUrl),
    embedUrl: stripSlash(
      getVal('GRAFANA_EMBED_URL') ||
        process.env.GRAFANA_EMBED_URL ||
        grafanaUrl,
    ),
    orgId: getVal('GRAFANA_ORG_ID') || process.env.GRAFANA_ORG_ID || '1',
    username: getVal('GRAFANA_USERNAME') || process.env.GRAFANA_USERNAME || '',
    password: getVal('GRAFANA_PASSWORD') || process.env.GRAFANA_PASSWORD || '',
    apiKey: getVal('GRAFANA_API_KEY') || process.env.GRAFANA_API_KEY || '',
  };

  return { superset, grafana };
};

export const isSupersetConfigured = async (workspaceId?: number | null) => {
  const { superset } = await getBiConfig(workspaceId);
  if (superset.baseUrl && superset.username && superset.password) {
    return true;
  }
  // No usable workspace BI Superset — allow env-only for elevated/admin flows
  // that call with workspaceId=null, or workspaces without BI_TOOLS URL.
  if (superset.fromWorkspace) {
    return false;
  }
  const envOnly = (await getBiConfig(null)).superset;
  return Boolean(envOnly.baseUrl && envOnly.username && envOnly.password);
};

export const isGrafanaConfigured = async (workspaceId?: number | null) => {
  const { grafana } = await getBiConfig(workspaceId);
  return Boolean(
    grafana.baseUrl &&
      (grafana.apiKey || (grafana.username && grafana.password)),
  );
};

export const resolveWorkspaceId = (
  context: any,
  explicitWorkspaceId?: number | string | null,
): number | undefined => {
  // Prefer explicit workspace from the client route (elevated admins often have no JWT workspace_id)
  if (explicitWorkspaceId != null && explicitWorkspaceId !== '') {
    const n = Number(explicitWorkspaceId);
    if (!Number.isNaN(n)) return n;
  }

  const headerRaw =
    context?.req?.headers?.['x-workspace-id'] ??
    context?.req?.headers?.['X-Workspace-Id'];
  if (headerRaw != null && headerRaw !== '') {
    const n = Number(headerRaw);
    if (!Number.isNaN(n)) return n;
  }

  const id = context?.user?.workspace_id;
  if (id == null || id === '') return undefined;
  const n = Number(id);
  return Number.isNaN(n) ? undefined : n;
};
