/**
 * Historical reports: Report Settings is the one place that decides which
 * role sees which BI dashboard, and in which folder.
 *
 *  - A role sees a dashboard when it is in a folder assigned to the role
 *    (Report Settings → Roles & Dashboards → folders) or is assigned to the
 *    role individually.
 *  - Users with manageDashboardReports see everything.
 *
 * Report Settings stores Superset dashboards in its catalog with
 * slug = Superset dashboard id, which is the id BI Studio uses.
 */
import models from "../../models";
import { reportRules } from "../report-rls";
import { GraphQLError } from "graphql";
import { resolveFolderDashboards } from "../../resolvers/dashboard-reports/report-folders";

type FolderNode = {
  id: number;
  name: string;
  description: string | null;
  color: string | null;
  dashboardIds: number[];
};

const supersetId = (d: any): number | null => {
  if (d?.source && d.source !== "superset") return null;
  const n = Number(d?.slug);
  return Number.isInteger(n) && n > 0 ? n : null;
};

const isHistoricalFolder = (f: any) => !f.folder_type || f.folder_type === "all" || f.folder_type === "historical";

/** Folders (with their Superset dashboard ids) for a role, or all folders when roleId is null. */
export async function historicalFolders(roleId: number | null, userId?: number): Promise<FolderNode[]> {
  const include = [{ model: models.folder_dashboard, as: "folder_dashboards", required: false }];
  let folders: any[];
  if (roleId === null) {
    folders = (await models.report_folder.findAll({ where: { is_active: true }, include, order: [["name", "ASC"]] })).map((f: any) =>
      f.toJSON(),
    );
  } else {
    const rows = await models.role_folder.findAll({
      where: { role_id: roleId },
      include: [{ model: models.report_folder, as: "folder", where: { is_active: true }, required: true, include }],
    });
    folders = rows.map((r: any) => r.folder.toJSON()).sort((a: any, b: any) => String(a.name).localeCompare(String(b.name)));
    const direct = await userReportGrants(userId);
    if (direct.folders.length) {
      const extra = await models.report_folder.findAll({ where: { id: direct.folders, is_active: true }, include });
      for (const row of extra) if (!folders.some(f => f.id === row.id)) folders.push(row.toJSON());
      folders.sort((a, b) => a.name.localeCompare(b.name));
    }
  }

  const result: FolderNode[] = [];
  for (const f of folders) {
    if (!isHistoricalFolder(f)) continue;
    const entries = await resolveFolderDashboards(f.folder_dashboards || [], models.dashboard, "historical",
      { requireActive: roleId !== null });
    result.push({
      id: Number(f.id),
      name: f.name,
      description: f.description || null,
      color: f.color || null,
      dashboardIds: entries.map(supersetId).filter((n: number | null): n is number => n !== null),
    });
  }
  return result;
}

async function individualDashboardIds(roleId: number): Promise<number[]> {
  const rows = await models.role_dashboard.findAll({
    where: { role_id: roleId },
    include: [{ model: models.dashboard, as: "dashboard", where: { is_active: true, dashboard_type: "historical" }, required: true }],
  });
  return rows.map((r: any) => supersetId(r.dashboard)).filter((n: number | null): n is number => n !== null);
}

// Never use the listing cache to decide whether a data request is unrestricted.
export async function dashboardRules(id: number, roleId?: number, userId?: number) {
  if (!roleId) throw new GraphQLError("Missing report role");
  const rows = await models.role_dashboard.findAll({
    where: { role_id: roleId },
    include: [{ model: models.dashboard, as: "dashboard", required: true,
      where: { is_active: true, dashboard_type: "historical" } }],
  });
  const direct = rows.filter((row: any) => supersetId(row.dashboard) === Number(id));
  if (direct.length) return direct.flatMap((row: any) => reportRules(row.filters));
  if ((await historicalFolders(roleId, userId)).some(folder => folder.dashboardIds.includes(Number(id)))) return [];
  if ((await userDashboardIds(userId)).has(Number(id))) return [];
  throw new GraphQLError("Dashboard access denied");
}

export async function userReportGrants(userId?: number): Promise<{folders:number[]; dashboards:number[]}> {
  if (!userId) return { folders: [], dashboards: [] };
  const rows = await models.user_report_access.findAll({ where: {user_id: userId}, raw: true });
  return {
    folders: rows.map((r:any) => Number(r.folder_id)).filter(Boolean),
    dashboards: rows.map((r:any) => Number(r.dashboard_id)).filter(Boolean),
  };
}

export async function userDashboardIds(userId?: number) {
  const direct = await userReportGrants(userId);
  const ids = new Set<number>();
  if (direct.folders.length) {
    const folders = await historicalFolders(-1, userId);
    folders.forEach(folder => folder.dashboardIds.forEach(id => ids.add(id)));
  }
  if (direct.dashboards.length) {
    const rows = await models.dashboard.findAll({ where: {
      id: direct.dashboards, is_active: true, dashboard_type: "historical", source: "superset"
    } });
    for (const row of rows) {
      const id = supersetId(row);
      if (id) ids.add(id);
    }
  }
  return ids;
}

const CACHE_MS = 15_000;
const cache = new Map<number, { at: number; ids: Promise<Set<number>> }>();

/** Superset dashboard ids a role may open (folders + individual assignments). */
export function assignedDashboardIds(roleId: number | undefined | null): Promise<Set<number>> {
  if (!roleId) return Promise.resolve(new Set());
  const hit = cache.get(roleId);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.ids;
  const ids = (async () => {
    const [folders, individual] = await Promise.all([historicalFolders(roleId), individualDashboardIds(roleId)]);
    return new Set([...folders.flatMap((f) => f.dashboardIds), ...individual]);
  })();
  ids.catch(() => cache.delete(roleId));
  cache.set(roleId, { at: Date.now(), ids });
  return ids;
}

/** Call after Report Settings changes assignments or folders. */
export function clearReportAccessCache() {
  cache.clear();
}
