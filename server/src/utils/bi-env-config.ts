import models from "../models";

/**
 * Superset / Grafana connection settings.
 *
 * Fetches overrides from the 'general_settings' table, falling back to
 * environment variables if not set in the DB.
 */
export const getBiConfig = async () => {
  let dbSettings: any[] = [];
  try {
    dbSettings = await models.general_settings.findAll({
      where: { type: "BI_TOOLS" },
    });
  } catch (e) {
    // Silent catch for tests or DB initialization
  }

  const getVal = (field: string) =>
    dbSettings.find((s) => s.field === field)?.value || "";

  const superset = {
    baseUrl: getVal("SUPERSET_URL") || process.env.SUPERSET_BASE_URL || "",
    embedUrl:
      getVal("SUPERSET_URL") ||
      process.env.SUPERSET_EMBED_URL ||
      process.env.SUPERSET_BASE_URL ||
      "",
    username:
      getVal("SUPERSET_USERNAME") || process.env.SUPERSET_USERNAME || "",
    password:
      getVal("SUPERSET_PASSWORD") || process.env.SUPERSET_PASSWORD || "",
    provider:
      getVal("SUPERSET_PROVIDER") || process.env.SUPERSET_PROVIDER || "db",
  };

  const grafana = {
    baseUrl: getVal("GRAFANA_URL") || process.env.GRAFANA_BASE_URL || "",
    embedUrl:
      getVal("GRAFANA_URL") ||
      process.env.GRAFANA_EMBED_URL ||
      process.env.GRAFANA_BASE_URL ||
      "",
    orgId: getVal("GRAFANA_ORG_ID") || process.env.GRAFANA_ORG_ID || "1",
    username: getVal("GRAFANA_USERNAME") || process.env.GRAFANA_USERNAME || "",
    password: getVal("GRAFANA_PASSWORD") || process.env.GRAFANA_PASSWORD || "",
  };

  return { superset, grafana };
};

export const isSupersetConfigured = async () => {
  const { superset } = await getBiConfig();
  return Boolean(superset.baseUrl && superset.username && superset.password);
};

export const isGrafanaConfigured = async () => {
  const { grafana } = await getBiConfig();
  return Boolean(grafana.baseUrl && grafana.username && grafana.password);
};
