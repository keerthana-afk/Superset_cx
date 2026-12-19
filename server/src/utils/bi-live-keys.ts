import { fetchSupersetDashboards } from "./superset-client";
import { fetchGrafanaDashboards } from "./grafana-client";
import { isSupersetConfigured, isGrafanaConfigured } from "./bi-env-config";

/**
 * Live identity keys for dashboards that currently exist on the configured
 * BI tools. Keys look like "superset:56", "superset:<uuid>", "grafana:<uid>".
 *
 * Used to hide local catalog rows whose dashboard was deleted in Superset /
 * Grafana (same approach as AgnoCon). When no BI tool could be reached,
 * filterActive=false and callers must NOT filter anything.
 */
type LiveKeys = { filterActive: boolean; keys: Set<string> };

let liveKeysCache: { expiresAt: number; value: LiveKeys } | null = null;

export const clearLiveDashboardKeysCache = () => {
  liveKeysCache = null;
};

export const getLiveDashboardKeys = async (): Promise<LiveKeys> => {
  if (liveKeysCache && liveKeysCache.expiresAt > Date.now()) {
    return liveKeysCache.value;
  }

  const keys = new Set<string>();
  let filterActive = false;

  if (await isSupersetConfigured()) {
    try {
      const rows = await fetchSupersetDashboards();
      filterActive = true;
      for (const d of rows || []) {
        if (d?.id != null && String(d.id).trim() !== "") keys.add(`superset:${String(d.id)}`);
        if (d?.embedded_uuid) keys.add(`superset:${String(d.embedded_uuid).toLowerCase()}`);
        if (d?.uuid) keys.add(`superset:${String(d.uuid).toLowerCase()}`);
        if (d?.slug) keys.add(`superset:${String(d.slug)}`);
      }
    } catch (e: any) {
      console.warn(`[LiveDashboardKeys] Superset: ${e?.message || e}`);
    }
  }

  if (await isGrafanaConfigured()) {
    try {
      const rows = await fetchGrafanaDashboards();
      filterActive = true;
      for (const d of rows || []) {
        if (d?.uid) keys.add(`grafana:${String(d.uid)}`);
        if (d?.slug) keys.add(`grafana:${String(d.slug)}`);
      }
    } catch (e: any) {
      console.warn(`[LiveDashboardKeys] Grafana: ${e?.message || e}`);
    }
  }

  const value = { filterActive, keys };
  liveKeysCache = { expiresAt: Date.now() + 30_000, value };
  return value;
};

/** True when a local catalog row still exists on its BI tool. */
export const dashboardMatchesLiveKeys = (dash: any, keys: Set<string>): boolean => {
  const source = String(dash?.source || "").toLowerCase();
  if (!source) return false;
  const candidates = [dash?.slug, dash?.external_id, dash?.embedded_uuid]
    .map((v) => (v == null ? "" : String(v).trim()))
    .filter(Boolean);
  return candidates.some(
    (c) => keys.has(`${source}:${c}`) || keys.has(`${source}:${c.toLowerCase()}`),
  );
};
