import { GraphQLError } from "graphql";
import { clearReportAccessCache } from "../../utils/bi-studio/report-access";
import moment from "moment";
import { Op } from "sequelize";
import { LIKE_OP } from '../../utils/core/dialect-helper';
import { sequelize } from "../../models";
import {
  getLiveDashboardKeys,
  dashboardMatchesLiveKeys,
} from "../../utils/bi-live-keys";

/**
 * Resolves folders with their dashboards by joining folder_dashboards → dashboards.
 *
 * A folder row's external_id can be the dashboard's external_id, the Superset
 * numeric id (slug), the embed UUID, or the local id (older saves). All are
 * matched, then entries pointing to the SAME local dashboard are collapsed —
 * this is what previously produced duplicate rows (one "Selected", one
 * "Missing / Deleted") for the same report.
 */
export const resolveFolderDashboards = async (
  folderDashboardRows: any[],
  dashboardModel: any,
  dashboardTypeFilter?: string,
  options?: { requireActive?: boolean },
) => {
  if (!folderDashboardRows || folderDashboardRows.length === 0) return [];

  const requireActive = options?.requireActive !== false;
  const extIds = folderDashboardRows.map((fd: any) => String(fd.external_id));
  const sources = [...new Set(folderDashboardRows.map((fd: any) => fd.source))];

  const where: any = {
    [Op.or]: [
      { external_id: { [Op.in]: extIds } },
      { slug: { [Op.in]: extIds } },
      { embedded_uuid: { [Op.in]: extIds } },
      { id: { [Op.in]: extIds.map(Number).filter((n) => Number.isFinite(n)) } },
    ],
    source: { [Op.in]: sources },
  };
  // Admin listing includes drafts (unpublished in Superset); end users only
  // ever see active (published) dashboards.
  if (requireActive) where.is_active = true;
  if (dashboardTypeFilter) where.dashboard_type = dashboardTypeFilter;

  const dashboards = await dashboardModel.findAll({ where, raw: true });
  const dashMap = new Map<string, any>();
  // Lower priority first, so external_id wins over slug/uuid/id on collision.
  dashboards.forEach((d: any) => {
    if (d.id) dashMap.set(`${d.source}_${d.id}`, d);
  });
  dashboards.forEach((d: any) => {
    if (d.embedded_uuid) dashMap.set(`${d.source}_${d.embedded_uuid}`, d);
    if (d.slug) dashMap.set(`${d.source}_${d.slug}`, d);
  });
  dashboards.forEach((d: any) => {
    if (d.external_id) dashMap.set(`${d.source}_${d.external_id}`, d);
  });

  const seenIds = new Set<string>();
  return folderDashboardRows
    .sort((a: any, b: any) => (a.sort_order || 0) - (b.sort_order || 0))
    .map((fd: any) => {
      const db = dashMap.get(`${fd.source}_${fd.external_id}`);
      return {
        // Report the dashboard's canonical external_id so the client and
        // later saves converge on one key per dashboard.
        external_id: db?.external_id ?? fd.external_id,
        source: fd.source,
        sort_order: fd.sort_order || 0,
        id: db?.id ?? null,
        name: db?.name ?? null,
        description: db?.description ?? null,
        dashboard_type: db?.dashboard_type ?? null,
        is_active: db?.is_active ?? false,
        slug: db?.slug ?? null,
        embedded_uuid: db?.embedded_uuid ?? null,
      };
    })
    .filter((entry: any) => entry.name !== null) // drop stale external_ids
    .filter((entry: any) => {
      const key = String(entry.id);
      if (seenIds.has(key)) return false;
      seenIds.add(key);
      return true;
    });
};

/** Drops entries whose dashboard no longer exists on Superset/Grafana. */
const filterToLive = (dashboards: any[], live: { filterActive: boolean; keys: Set<string> }) =>
  live.filterActive
    ? dashboards.filter((d: any) => dashboardMatchesLiveKeys(d, live.keys))
    : dashboards;

export default {
  Query: {
    reportFolders: async (_: any, { searchText }: any, context: any) => {
      try {
        const where: any = {};
        if (searchText) {
          where[Op.or] = [
            { name: { [LIKE_OP]: `%${searchText}%` } },
            { description: { [LIKE_OP]: `%${searchText}%` } },
          ];
        }

        const folders = await context.models.report_folder.findAll({
          where,
          include: [
            {
              model: context.models.folder_dashboard,
              as: "folder_dashboards",
              required: false,
            },
          ],
          order: [["updated_at", "DESC"]],
        });

        const live = await getLiveDashboardKeys();

        const result = await Promise.all(
          folders.map(async (f: any) => {
            const folderData = f.toJSON();
            const fdRows = folderData.folder_dashboards || [];
            const dashboards = filterToLive(
              await resolveFolderDashboards(
                fdRows,
                context.models.dashboard,
                undefined,
                { requireActive: false },
              ),
              live,
            );
            return {
              ...folderData,
              dashboards,
              dashboards_count: dashboards.length,
            };
          }),
        );

        return result;
      } catch (error: any) {
        console.error("[reportFolders] Query Error:", error);
        throw new GraphQLError("Failed to fetch report folders", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: error.message },
        });
      }
    },

    myReportFolders: async (_: any, { dashboardType }: any, context: any) => {
      try {
        const roleId = context.user?.role_id;
        if (!roleId) return [];

        // Get folders explicitly assigned to this role
        const roleFolders = await context.models.role_folder.findAll({
          where: { role_id: roleId },
          include: [
            {
              model: context.models.report_folder,
              as: "folder",
              where: { is_active: true },
              required: true,
              include: [
                {
                  model: context.models.folder_dashboard,
                  as: "folder_dashboards",
                  required: false,
                },
              ],
            },
          ],
        });

        const userFolders: any[] = [];

        for (const rf of roleFolders) {
          const folder = rf.folder;
          if (!folder) continue;

          const folderData = folder.toJSON();

          // Filter by folder_type vs active tab
          if (
            dashboardType &&
            folderData.folder_type &&
            folderData.folder_type !== "all" &&
            folderData.folder_type !== dashboardType
          ) {
            continue;
          }

          const fdRows = folderData.folder_dashboards || [];
          const dashboards = await resolveFolderDashboards(
            fdRows,
            context.models.dashboard,
            dashboardType || undefined,
          );

          if (dashboards.length === 0) continue; // skip empty folders

          userFolders.push({
            ...folderData,
            dashboards,
            dashboards_count: dashboards.length,
          });
        }

        return userFolders;
      } catch (error: any) {
        console.error("[myReportFolders] Query Error:", error);
        throw new GraphQLError("Failed to fetch user report folders", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: error.message },
        });
      }
    },
  },

  Mutation: {
    upsertReportFolder: async (_: any, args: any, context: any) => {
      clearReportAccessCache(); // Historical Report access follows Report Settings
      try {
        let { id, name, description, color, folder_type, is_active } = args;
        const userId = context.user?.id;
        const timestamp = moment.utc().format();

        if (name) {
          name = name.trim();

          if (name.length === 0) {
            throw new GraphQLError("Folder name cannot be empty or only spaces.", {
              extensions: { code: "BAD_USER_INPUT" },
            });
          }

          if (name.length > 50) {
            throw new GraphQLError("Folder name exceeds maximum allowed length of 50 characters.", {
              extensions: { code: "BAD_USER_INPUT" },
            });
          }

          if (!/^[a-zA-Z0-9\s_\-]+$/.test(name)) {
            throw new GraphQLError("Folder name can only contain letters, numbers, spaces, underscores, and hyphens.", {
              extensions: { code: "BAD_USER_INPUT" },
            });
          }
        }

        if (description) {
          description = description.trim();
          if (description.length > 255) {
            throw new GraphQLError("Description exceeds maximum allowed length of 255 characters.", {
              extensions: { code: "BAD_USER_INPUT" },
            });
          }
        }

        // Check for duplicate folder name
        const whereClause: any = { name: { [LIKE_OP]: name } };
        if (id) {
          whereClause.id = { [Op.ne]: id };
        }
        const existingFolder = await context.models.report_folder.findOne({
          where: whereClause,
        });
        if (existingFolder) {
          throw new GraphQLError(
            "Folder name already exists. Please choose another name.",
            { extensions: { code: "BAD_USER_INPUT" } },
          );
        }

        let folder;
        if (id) {
          folder = await context.models.report_folder.findByPk(id);
          if (!folder) {
            throw new GraphQLError("Report folder not found", {
              extensions: { code: "NOT_FOUND" },
            });
          }
          await folder.update({
            name,
            description,
            color: color || "blue",
            folder_type: folder_type || "all",
            is_active: is_active ?? true,
            updated_by: userId,
            updated_at: timestamp,
          });
        } else {
          folder = await context.models.report_folder.create({
            name,
            description,
            color: color || "blue",
            folder_type: folder_type || "all",
            is_active: is_active ?? true,
            created_by: userId,
            updated_by: userId,
          });
        }

        return {
          success: true,
          message: `Report folder '${name}' ${id ? "updated" : "created"} successfully`,
          folder,
        };
      } catch (error: any) {
        if (error instanceof GraphQLError) throw error;
        console.error("[upsertReportFolder] Mutation Error:", error);
        throw new GraphQLError("Failed to save report folder", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: error.message },
        });
      }
    },

    /**
     * Replaces all dashboard entries for a folder.
     * Each entry uses external_id + source (sync-stable identifiers),
     * NOT local dashboard.id which can change on re-sync.
     */
    setFolderDashboards: async (_: any, args: any, context: any) => {
      clearReportAccessCache(); // Historical Report access follows Report Settings
      try {
        const { folder_id, dashboards } = args;

        const folder = await context.models.report_folder.findByPk(folder_id);
        if (!folder) {
          throw new GraphQLError("Report folder not found", {
            extensions: { code: "NOT_FOUND" },
          });
        }

        // Resolve every incoming entry to its local dashboard so two keys for
        // the same report (UUID + numeric id) are stored only once, under the
        // dashboard's canonical external_id.
        const incoming = (dashboards || [])
          .map((d: any) => ({
            external_id: d?.external_id == null ? "" : String(d.external_id).trim(),
            source: d?.source == null ? "" : String(d.source).trim(),
            sort_order: d?.sort_order,
          }))
          .filter((d: any) => d.external_id && d.source);

        const extIds = incoming.map((d: any) => d.external_id);
        const catalog = extIds.length
          ? await context.models.dashboard.findAll({
              where: {
                [Op.or]: [
                  { external_id: { [Op.in]: extIds } },
                  { slug: { [Op.in]: extIds } },
                  { embedded_uuid: { [Op.in]: extIds } },
                  { id: { [Op.in]: extIds.map(Number).filter((n: number) => Number.isFinite(n)) } },
                ],
              },
              raw: true,
            })
          : [];
        const findDash = (ext: string, source: string) =>
          catalog.find((c: any) => c.source === source && String(c.external_id) === ext) ||
          catalog.find(
            (c: any) =>
              c.source === source &&
              (String(c.slug) === ext || String(c.embedded_uuid) === ext),
          ) ||
          catalog.find((c: any) => c.source === source && String(c.id) === ext);

        const seen = new Set<string>();
        const rows: any[] = [];
        incoming.forEach((d: any, idx: number) => {
          const dash = findDash(d.external_id, d.source);
          const externalId = dash?.external_id ? String(dash.external_id) : d.external_id;
          const key = dash ? `id:${dash.id}` : `${d.source}\0${externalId}`;
          if (seen.has(key)) return;
          seen.add(key);
          rows.push({
            folder_id,
            external_id: externalId,
            source: d.source,
            sort_order: d.sort_order ?? idx,
            created_at: new Date(),
            updated_at: new Date(),
          });
        });

        // Replace all existing entries for this folder atomically.
        const transaction = await sequelize.transaction();
        try {
          await context.models.folder_dashboard.destroy({
            where: { folder_id },
            transaction,
          });
          if (rows.length > 0) {
            await context.models.folder_dashboard.bulkCreate(rows, { transaction });
          }
          await transaction.commit();
        } catch (err) {
          await transaction.rollback().catch(() => null);
          throw err;
        }

        const updatedFolder = await context.models.report_folder.findByPk(
          folder_id,
          {
            include: [
              {
                model: context.models.folder_dashboard,
                as: "folder_dashboards",
              },
            ],
          },
        );

        return {
          success: true,
          message: `Dashboards for folder '${folder.name}' updated successfully`,
          folder: updatedFolder,
        };
      } catch (error: any) {
        if (error instanceof GraphQLError) throw error;
        console.error("[setFolderDashboards] Mutation Error:", error);
        throw new GraphQLError("Failed to set folder dashboards", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: error.message },
        });
      }
    },

    deleteReportFolder: async (_: any, { id }: any, context: any) => {
      clearReportAccessCache(); // Historical Report access follows Report Settings
      try {
        const folder = await context.models.report_folder.findByPk(id);
        if (!folder) {
          throw new GraphQLError("Report folder not found", {
            extensions: { code: "NOT_FOUND" },
          });
        }

        // folder_dashboards rows are cascade-deleted via FK
        await folder.destroy();
        return {
          success: true,
          message: "Report folder deleted successfully",
        };
      } catch (error: any) {
        console.error("[deleteReportFolder] Mutation Error:", error);
        throw new GraphQLError("Failed to delete report folder", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: error.message },
        });
      }
    },
  },
}
