import axios from 'axios';
import { CookieJar } from 'tough-cookie';
import { wrapper } from 'axios-cookiejar-support';
import models, { sequelize } from '../../models';

const logger = {
  info: (msg: string, meta?: any) => console.log(msg, meta),
  error: (msg: string, meta?: any) => console.error(msg, meta),
};

const SUPERSET_URL = process.env.SUPERSET_URL || 'http://192.168.9.116:8088';
const SUPERSET_USERNAME = process.env.SUPERSET_USERNAME || 'admin';
const SUPERSET_PASSWORD = process.env.SUPERSET_PASSWORD || 'admin';
const SUPERSET_PROVIDER = process.env.SUPERSET_PROVIDER || 'db';

// In production, GRAFANA_URL should be the public URL accessible by the browser
const GRAFANA_URL = process.env.GRAFANA_URL || 'http://192.168.9.116:3000';
const GRAFANA_API_KEY = process.env.GRAFANA_API_KEY;
const GRAFANA_USERNAME = process.env.GRAFANA_USERNAME || 'admin';
const GRAFANA_PASSWORD = process.env.GRAFANA_PASSWORD || 'Admin@123';

const ADMIN_ROLES = [
  'Super Admin',
  'Application Admin',
  'Organization Admin',
  'Workspace Admin',
];

function createSupersetClient() {
  const jar = new CookieJar();
  const client = wrapper(axios.create({ withCredentials: true }));
  (client.defaults as any).jar = jar;
  return client;
}

export async function getSupersetAccessToken() {
  const response = await axios.post(
    `${SUPERSET_URL}/api/v1/security/login`,
    {
      username: SUPERSET_USERNAME,
      password: SUPERSET_PASSWORD,
      provider: SUPERSET_PROVIDER,
      refresh: true,
    },
    {
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
    },
  );
  return response.data.access_token;
}

export async function performSupersetHandshake(
  resources: any[],
  rls: any[],
  user: any,
): Promise<string> {
  const client = createSupersetClient();
  const accessToken = await getSupersetAccessToken();

  const csrfResp = await client.get(
    `${SUPERSET_URL}/api/v1/security/csrf_token/`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'X-Requested-With': 'XMLHttpRequest',
        Referer: SUPERSET_URL,
      },
    },
  );

  const csrfToken =
    csrfResp.data.result || csrfResp.data.csrf_token || csrfResp.data.value;

  const guestTokenResp = await client.post(
    `${SUPERSET_URL}/api/v1/security/guest_token/`,
    { resources, rls, user },
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'X-CSRFToken': csrfToken,
        'X-Requested-With': 'XMLHttpRequest',
        Referer: SUPERSET_URL,
      },
    },
  );

  return guestTokenResp.data.token;
}

import { guestRules } from "../bi-studio/row-rules";

export async function generateSupersetGuestToken(
  dashboardId: number,
  userId: number,
  inputRls: any[],
  roleId: number,
) {
  // 1. Auth and Membership
  const accessToken = await getSupersetAccessToken();
  const membership = await (models.workspace_member as any).findOne({
    where: { user_id: userId },
  });
  if (!membership) throw new Error('User membership not found');

  const role = await (models.role as any).findByPk(membership.role_id);
  if (!role) throw new Error('Role not found');

  const isAdmin = ADMIN_ROLES.includes(role.role_label);
  const dashboardPermission = isAdmin
    ? { report_configurations: [] }
    : role?.report_permissions?.find((p: any) => p.dashboard_id == dashboardId);

  if (!dashboardPermission && !isAdmin)
    throw new Error('No access to this dashboard');

  // 2. Resolve Embedded UUID — READ-ONLY. Never auto-enable embedding (this
  //    used to POST allowed_domains ['*'], i.e. "any website may embed").
  //    Embedding must be enabled by an admin with explicit allowed domains.
  let dashboardUuid: string;
  try {
    const uuidResp = await axios.get(
      `${SUPERSET_URL}/api/v1/dashboard/${dashboardId}/embedded`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    );
    const domains: string[] = (uuidResp.data?.result?.allowed_domains || [])
      .map((d: any) => String(d || '').trim())
      .filter(Boolean);
    if (domains.length === 0 || domains.includes('*')) {
      throw new Error(
        `Dashboard ${dashboardId} has no specific allowed domains for embedding. ` +
          `An admin must set allowed domains in Report Settings → Embedded Settings.`,
      );
    }
    dashboardUuid = uuidResp.data.result.uuid;
  } catch (err: any) {
    if (err.response?.status === 404) {
      throw new Error(
        `Embedding is not enabled for dashboard ${dashboardId}. ` +
          `An admin must enable it with allowed domains in Report Settings → Embedded Settings.`,
      );
    } else {
      throw err;
    }
  }

  // 3. Dataset IDs for RLS
  const datasetsResp = await axios.get(
    `${SUPERSET_URL}/api/v1/dashboard/${dashboardId}/datasets`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );
  const datasetIds = datasetsResp.data.result.map((d: any) => d.id);

  // 4. Verification-based RLS
  const reportConfigurations =
    inputRls && inputRls.length > 0
      ? inputRls
      : dashboardPermission.report_configurations || [];
  const validRlsRules: any[] = [];

  if (reportConfigurations.length > 0 && datasetIds.length > 0) {
    for (const dsId of datasetIds) {
      try {
        const dsDetailResp = await axios.get(
          `${SUPERSET_URL}/api/v1/dataset/${dsId}`,
          {
            headers: { Authorization: `Bearer ${accessToken}` },
          },
        );
        const columns = dsDetailResp.data.result.columns.map(
          (c: any) => c.column_name,
        );

        for (const config of reportConfigurations) {
          const rawFilterBy =
            config.filter_by ||
            (config.clause ? config.clause.split('=')[0].trim() : null);
          const rawValues =
            config.values ||
            (config.clause
              ? config.clause.split('=')[1].replace(/'/g, '').trim()
              : null);
          if (!rawFilterBy) continue;

          const filterName = String(rawFilterBy).toLowerCase().trim();
          const actualColumn = columns.find(
            (c: string) => c.toLowerCase().trim() === filterName,
          );

          if (actualColumn) {
            validRlsRules.push({
              clause: `${actualColumn} = '${rawValues}'`,
              dataset: Number(dsId),
            });
          }
        }
      } catch (dsErr) {
        console.error(`RLS verification failed for dataset ${dsId}`);
      }
    }
  }

  // 5. Handshake
  const token = await performSupersetHandshake(
    [{ type: 'dashboard', id: dashboardUuid }],
    [...validRlsRules, ...await guestRules({ userId, roleId })],
    { username: 'admin', first_name: 'Embed', last_name: 'User' },
  );

  return {
    guestToken: token,
    uuid: dashboardUuid,
  };
}

export async function fetchHistoricalDashboards(userId: number) {
  const membership = await (models.workspace_member as any).findOne({
    where: { user_id: userId },
  });
  if (!membership) throw new Error('User not found in any workspace');

  const role = await (models.role as any).findByPk(membership.role_id);
  if (!role) throw new Error('Role not found');

  const isAdmin = ADMIN_ROLES.includes(role.role_label);
  const permissions = role.report_permissions || [];
  const allowedConfigs = permissions.filter(
    (p: any) => p.dashboard_type === 'historical reports' || !p.dashboard_type,
  );
  const allowedIds = allowedConfigs.map((p: any) => Number(p.dashboard_id));

  if (!allowedIds.length && !isAdmin)
    return { success: true, dashboards: [], userRole: role.role_label };

  const token = await getSupersetAccessToken();
  const response = await axios.get(
    `${SUPERSET_URL}/api/v1/dashboard/?q=(page_size:100)`,
    {
      headers: { Authorization: `Bearer ${token}` },
    },
  );

  const dashboards = await Promise.all(
    response.data.result
      .filter((d: any) => isAdmin || allowedIds.includes(d.id))
      .map(async (d: any) => {
        const config = allowedConfigs.find(
          (c: any) => Number(c.dashboard_id) === d.id,
        );
        let dataset_ids: number[] = [];
        try {
          const datasetsResp = await axios.get(
            `${SUPERSET_URL}/api/v1/dashboard/${d.id}/datasets`,
            {
              headers: { Authorization: `Bearer ${token}` },
            },
          );
          dataset_ids = datasetsResp.data.result.map((ds: any) => ds.id);
        } catch (err) {
          logger.error(`Failed to fetch datasets for dashboard ${d.id}`);
        }

        return {
          dashboard_id: d.id,
          dashboard_name: d.dashboard_title,
          dashboard_type: 'historical reports',
          user_role: role.role_label,
          isAvailable: d.published,
          uuid: d.uuid,
          dataset_ids,
          report_configurations: config ? config.report_configurations : [],
        };
      }),
  );

  return { success: true, dashboards, userRole: role.role_label };
}

export async function fetchLiveDashboards(userId: number) {
  const membership = await (models.workspace_member as any).findOne({
    where: { user_id: userId },
  });
  if (!membership) throw new Error('User membership not found');

  const role = await (models.role as any).findByPk(membership.role_id);
  if (!role) throw new Error('Role not found');

  const isAdmin = ADMIN_ROLES.includes(role.role_label);
  const permissions = role.report_permissions || [];
  const allowedIds = permissions
    .filter(
      (p: any) =>
        p.dashboard_type === 'live' || p.dashboard_type === 'realtime',
    )
    .map((p: any) => p.dashboard_id);

  if (allowedIds.length === 0 && !isAdmin)
    return { success: true, dashboards: [] };

  const headers: any = { 'Content-Type': 'application/json' };
  if (GRAFANA_API_KEY) {
    headers['Authorization'] = `Bearer ${GRAFANA_API_KEY}`;
  } else {
    const auth = Buffer.from(
      `${GRAFANA_USERNAME}:${GRAFANA_PASSWORD}`,
    ).toString('base64');
    headers['Authorization'] = `Basic ${auth}`;
  }

  const response = await axios.get(`${GRAFANA_URL}/api/search?type=dash-db`, {
    headers,
  });
  const allGrafanaDashboards = response.data;

  const dashboards = allGrafanaDashboards
    .filter(
      (d: any) =>
        isAdmin ||
        allowedIds.includes(d.id) ||
        allowedIds.includes(Number(d.id)),
    )
    .map((d: any) => ({
      dashboard_id: d.id,
      dashboard_name: d.title,
      user_role: role.role_label,
      isAvailable: true,
      grafana_uid: d.uid,
      url: d.url,
    }));

  return { success: true, dashboards };
}

export async function fetchDashboardColumns(dashboardId: number) {
  const token = await getSupersetAccessToken();

  // 1. Get datasets for the dashboard
  let datasetIds: number[] = [];
  try {
    const datasetsResp = await axios.get(
      `${SUPERSET_URL}/api/v1/dashboard/${dashboardId}/datasets`,
      {
        headers: { Authorization: `Bearer ${token}` },
      },
    );
    datasetIds = datasetsResp.data.result.map((d: any) => d.id);
  } catch (dsErr: any) {
    // Fallback: search for dashboard ID in the list
    const dashListResp = await axios.get(`${SUPERSET_URL}/api/v1/dashboard/`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const foundDash = dashListResp.data.result.find(
      (d: any) => d.id == dashboardId || d.uuid == dashboardId,
    );
    if (foundDash) {
      const datasetsResp2 = await axios.get(
        `${SUPERSET_URL}/api/v1/dashboard/${foundDash.id}/datasets`,
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      datasetIds = datasetsResp2.data.result.map((d: any) => d.id);
    }
  }

  if (!datasetIds || datasetIds.length === 0) {
    return { success: true, columns: [] };
  }

  const allColumns = new Set<string>();

  for (const dsId of datasetIds) {
    try {
      const dsDetailResp = await axios.get(
        `${SUPERSET_URL}/api/v1/dataset/${dsId}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );

      const columns = dsDetailResp.data.result.columns;
      if (Array.isArray(columns)) {
        columns.forEach((c: any) => {
          if (c.column_name && c.filterable && c.groupby) {
            const isMetricName =
              /(_calls|_count|_total|_rate|_percentage)$|^(answered|dropped|missed|total)_/i.test(
                c.column_name,
              );
            if (!isMetricName) {
              allColumns.add(c.column_name);
            }
          }
        });
      }
    } catch (colErr: any) {
      console.error(`Failed to fetch columns for dataset ${dsId}`);
    }
  }

  return { success: true, columns: Array.from(allColumns).sort() };
}

export async function fetchAllSupersetDashboards() {
  const token = await getSupersetAccessToken();
  const response = await axios.get(`${SUPERSET_URL}/api/v1/dashboard/`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  const dashboards = response.data.result.map((d: any) => ({
    dashboard_id: d.id,
    dashboard_name: d.dashboard_title,
    dashboard_type: 'historical reports',
    url: d.url,
    slug: d.slug,
    isAvailable: d.published,
    uuid: d.uuid,
  }));

  return { success: true, dashboards };
}

export async function fetchAllGrafanaDashboards() {
  const headers: any = { 'Content-Type': 'application/json' };
  if (GRAFANA_API_KEY) {
    headers['Authorization'] = `Bearer ${GRAFANA_API_KEY}`;
  } else {
    const auth = Buffer.from(
      `${GRAFANA_USERNAME}:${GRAFANA_PASSWORD}`,
    ).toString('base64');
    headers['Authorization'] = `Basic ${auth}`;
  }

  const response = await axios.get(`${GRAFANA_URL}/api/search?type=dash-db`, {
    headers,
  });
  const dashboards = response.data.map((d: any) => ({
    dashboard_id: d.id,
    dashboard_name: d.title,
    dashboard_type: 'live',
    grafana_uid: d.uid,
    url: d.url,
  }));

  return { success: true, dashboards };
}

export async function getLiveReportEmbeddedUrl(
  userId: number,
  dashboardId: number,
) {
  const membership = await (models.workspace_member as any).findOne({
    where: { user_id: userId },
  });
  if (!membership) throw new Error('User membership not found');

  const role = await (models.role as any).findByPk(membership.role_id);
  if (!role) throw new Error('Role not found');

  const permissions = role.report_permissions || [];
  const isAdmin = ADMIN_ROLES.includes(role.role_label);

  let targetDashboardId = dashboardId;
  if (!isAdmin) {
    const dashboardPermission = permissions.find(
      (p: any) =>
        (p.dashboard_type === 'live' || p.dashboard_type === 'realtime') &&
        p.dashboard_id == dashboardId,
    );
    if (!dashboardPermission)
      throw new Error('Dashboard not authorized for this role');
    targetDashboardId = dashboardPermission.dashboard_id;
  }

  const headers: any = { 'Content-Type': 'application/json' };
  if (GRAFANA_API_KEY) {
    headers['Authorization'] = `Bearer ${GRAFANA_API_KEY}`;
  } else {
    const auth = Buffer.from(
      `${GRAFANA_USERNAME}:${GRAFANA_PASSWORD}`,
    ).toString('base64');
    headers['Authorization'] = `Basic ${auth}`;
  }

  const response = await axios.get(`${GRAFANA_URL}/api/search?type=dash-db`, {
    headers,
  });
  const dashboard = response.data.find((d: any) => d.id == targetDashboardId);

  if (!dashboard) throw new Error('Configured dashboard not found in Grafana');

  return {
    success: true,
    guestToken: `${GRAFANA_URL}${dashboard.url}?kiosk`, // Using guestToken field for URL
    uuid: dashboard.uid,
  };
}
