import { supersetHealth } from "../../utils/bi-studio/superset-api";
import models, { sequelize } from "../../models";
import { historicalFolders, userReportGrants, clearReportAccessCache } from "../../utils/bi-studio/report-access";
import { compileClause, validateRule } from "../../utils/bi-studio/row-policy";
import { listRules } from "../../utils/bi-studio/row-rules";
import {
  charts,
  dashboards,
  databases,
  datasets,
  runSql,
} from "../../utils/bi-studio/bi-service";
import {
  getMetaConfigStatus,
  applyToSuperset,
  saveMetaConfig,
  testMetaDb,
  testRedis,
  startMetaMigration,
  metaMigrationStatus,
  resetMetaConfig,
} from "../../utils/bi-studio/meta-config";
import { exportAssets, importAssets } from "../../utils/bi-studio/transfer";
import { dashboardRoleOptions, RoleGrant } from "../../utils/bi-studio/dashboard-permissions";

const canManage = (ctx: any) =>
  Array.isArray(ctx?.user?.permissions) && ctx.user.permissions.includes("manageDashboardReports");
const dashboardActor = (ctx: any) => ({ canManage: canManage(ctx), roleId: Number(ctx.user.role_id), userId: Number(ctx.user.id) });
const chartActor = (ctx: any) => ({ userId: ctx?.user?.id ?? null, email: ctx?.user?.email ?? null });

async function datasetOptions() {
  const options = [];
  for (let page = 0; ; page++) {
    const { items, count } = await datasets.list(null, page, 100);
    options.push(...items);
    if (!items.length || options.length >= count) return options;
  }
}

const biStudioResolver = {
  Query: {
    biUserReports: async (_: any, { userId }: any) => ({
      users: await models.user.findAll({ attributes: ["id", "first_name", "last_name", "email"], raw: true, order: [["first_name", "ASC"]] }),
      folders: (await historicalFolders(null)).map(({ id, name }) => ({ id, name })),
      reports: await models.dashboard.findAll({ attributes: ["id", "name"], raw: true,
        where: { is_active: true, source: "superset", dashboard_type: "historical" }, order: [["name", "ASC"]] }),
      selected: await userReportGrants(userId),
    }),
    biRowRules: async () => ({
      datasets: await datasetOptions(),
      rules: await listRules(),
      roles: await models.role.findAll({ attributes: ["id", "name"], raw: true, order: [["name", "ASC"]] }),
      users: await models.user.findAll({ attributes: ["id", "first_name", "last_name", "email"], raw: true, order: [["first_name", "ASC"]] }),
    }),
    biStatus: async (_: any, __: any, ctx: any) => ({
      ...(await supersetHealth()),
      canManage: canManage(ctx),
      canAdmin: Array.isArray(ctx?.user?.permissions) && ctx.user.permissions.includes("updateGeneralSettings"),
    }),

    biDatabases: () => databases.list(),
    biDatabaseSchemas: (_: any, { databaseId }: any) => databases.schemas(databaseId),
    biDatabaseTables: (_: any, { databaseId, schema }: any) => databases.tables(databaseId, schema),

    biDatasets: (_: any, { search, page, pageSize }: any) => datasets.list(search, page, pageSize),
    biDataset: (_: any, { id }: any) => datasets.get(id),

    biCharts: (_: any, { search, datasetId, page, pageSize }: any, ctx: any) =>
      charts.list(search, datasetId, page, pageSize, chartActor(ctx)),
    biChart: (_: any, { id }: any, ctx: any) => charts.get(id, chartActor(ctx)),
    biChartData: (_: any, { chartId, filters }: any, ctx: any) => charts.data(chartId, filters, true, dashboardActor(ctx)),

    biDashboards: (_: any, { search, page, pageSize, publishedOnly }: any, ctx: any) =>
      dashboards.list(dashboardActor(ctx), !!publishedOnly, search, page, pageSize),
    biDashboard: (_: any, { id }: any, ctx: any) => dashboards.get(id, dashboardActor(ctx)),
    biReportFolders: (_: any, __: any, ctx: any) => dashboards.reportFolders(dashboardActor(ctx)),
    biDashboardChartData: (_: any, { dashboardId, chartId, filters }: any, ctx: any) =>
      dashboards.chartData(dashboardId, chartId, filters, dashboardActor(ctx)),
    biDashboardFilterValues: (_: any, { dashboardId, filterId, search }: any, ctx: any) =>
      dashboards.filterValues(dashboardId, filterId, search, dashboardActor(ctx)),
    biDashboardChartCsv: (_: any, { dashboardId, chartId, filters }: any, ctx: any) =>
      dashboards.downloadChart(dashboardId, chartId, filters, dashboardActor(ctx)),
    biDashboardPermissions: async (_: any, { id }: { id: number }) => {
      const [permissions, roles] = await Promise.all([dashboards.permissions(id), dashboardRoleOptions()]);
      return { ...permissions, roles };
    },

    biMetaConfig: () => getMetaConfigStatus(),
    biMetaMigrationStatus: () => metaMigrationStatus(),
  },

  Mutation: {
    biSaveUserReports: async (_: any, { userId, folders, dashboards }: {userId:number; folders:number[]; dashboards:number[]}) => {
      const folderIds = [...new Set(folders)];
      const reportIds = [...new Set(dashboards)];
      await sequelize.transaction(async transaction => {
        const user = await models.user.findByPk(userId, { transaction, lock: transaction.LOCK.UPDATE });
        if (!user || await models.report_folder.count({ transaction, where: {
          id: folderIds, is_active: true, folder_type: ["all", "historical"]
        } }) !== folderIds.length || await models.dashboard.count({ transaction, where: {
          id: reportIds, is_active: true, source: "superset", dashboard_type: "historical"
        } }) !== reportIds.length) throw new Error("The selected user or report is no longer available");
        await models.user_report_access.destroy({ where: { user_id: userId }, transaction });
        await models.user_report_access.bulkCreate([
          ...folderIds.map(folder_id => ({ user_id: userId, folder_id })),
          ...reportIds.map(dashboard_id => ({ user_id: userId, dashboard_id })),
        ], { transaction });
      });
      return true;
    },
    biSaveRowRule: async (_: any, { id, input }: any) => {
      const rule = validateRule(input);
      for (const dataset of rule.datasets) {
        const ds = await datasets.get(dataset);
        compileClause(rule.clause, 1, new Set(ds.columns.map((c: any) => c.name)));
      }
      for (const [model, ids] of [[models.role, rule.roles], [models.user, rule.users]] as const) {
        if (ids.length && await model.count({ where: { id: ids } }) !== ids.length)
          throw new Error("A selected role or user no longer exists");
      }
      if (id < 0) {
        const existing = await models.legacy_bi_rule.findByPk(-id);
        if (!existing) throw new Error("Rule no longer exists");
        const { name, datasets: datasetIds, roles: roleIds, users: userIds, ...rest } = rule;
        await existing.update({ name, definition: JSON.stringify({ ...rest, datasetIds, roleIds, userIds }) });
        return true;
      }
      const definition = JSON.stringify(rule);
      if (id == null) await models.bi_row_rule.create({ definition });
      else {
        const row = await models.bi_row_rule.findByPk(id);
        if (!row) throw new Error("Rule no longer exists");
        await row.update({ definition });
      }
      return true;
    },
    biDeleteRowRule: async (_: any, { id }: any) => id < 0
      ? !!(await models.legacy_bi_rule.destroy({ where: { id: -id } }))
      : !!(await models.bi_row_rule.destroy({ where: { id } })),
    biTestDatabase: (_: any, { input }: any) => databases.test(input || {}),
    biSaveDatabase: (_: any, { id, input }: any) => databases.save(id, input || {}),
    biDeleteDatabase: (_: any, { id }: any) => databases.remove(id),

    biSaveDataset: (_: any, { id, input }: any) => datasets.save(id, input || {}),
    biRefreshDataset: (_: any, { id }: any) => datasets.refresh(id),
    biDeleteDataset: (_: any, { id }: any) => datasets.remove(id),

    biRunSql: (_: any, { databaseId, sql, schema, limit }: any) => runSql(databaseId, sql, schema, limit),

    biPreviewChart: (_: any, { spec }: any, ctx: any) => charts.preview(spec, dashboardActor(ctx)),
    biSaveChart: (_: any, { id, input }: any, ctx: any) => charts.save(id, input || {}, chartActor(ctx)),
    biDeleteChart: (_: any, { id }: any) => charts.remove(id),

    biSaveDashboard: async (_: any, { id, input }: any) => {
      const saved = await dashboards.save(id, input || {});
      await models.dashboard.update({ name: saved.title, is_active: saved.published }, {
        where: { source: "superset", dashboard_type: "historical", slug: String(saved.id) },
      });
      clearReportAccessCache();
      return saved;
    },
    biDeleteDashboard: (_: any, { id }: any) => dashboards.remove(id),
    biSaveDashboardPermissions: (_: any, { id, restricted, grants }: { id: number; restricted: boolean; grants: RoleGrant[] }) =>
      dashboards.savePermissions(id, restricted, grants),

    biSaveMetaConfig: (_: any, { input }: any, ctx: any) => saveMetaConfig(input || {}, ctx?.user?.id),
    biTestMetaDb: (_: any, { input }: any) => testMetaDb(input || {}),
    biTestMetaRedis: (_: any, { input }: any) => testRedis(input || {}),
    biApplyMetaConfig: () => applyToSuperset(),
    biStartMetaMigration: (_: any, { input }: any) => startMetaMigration(input || {}),
    biResetMetaConfig: () => resetMetaConfig(),

    biExportAssets: (_: any, { kind, ids }: any) => exportAssets(kind, ids),
    biImportAssets: (_: any, { kind, input }: any) => importAssets(kind, input || {}),
  },
};

export default biStudioResolver;
