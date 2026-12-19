import {
  fetchHistoricalDashboards,
  fetchLiveDashboards,
  generateSupersetGuestToken,
  fetchDashboardColumns,
  fetchAllSupersetDashboards,
  fetchAllGrafanaDashboards,
  getLiveReportEmbeddedUrl,
} from '../../utils/analytics/analytics-helper';
import { sequelize } from '../../models'; // To run raw queries if needed
// Dummy access-scope for COJ
const applyScopeIdFilter = (where: any, type: string, user: any) => where;
const enrichContextWithAccessScope = async (context: any, workspaceId: number) => {};
const isScopeRestricted = (user: any, workspaceId: number) => false;
const { Op } = require('sequelize');

const DASHBOARD_SETTING_TYPE = 'dashboard';
const VIEW_MANAGER_SETTING_TYPE = 'view_manager';

function parseSettingConfig(config: any): any {
  if (!config) return null;
  return typeof config === 'string' ? JSON.parse(config) : config;
}

function getConfigArray(config: any, key: string): any[] {
  const parsed = parseSettingConfig(config);
  if (!parsed) return [];
  // Backward compat: old format stored a flat array per setting type
  if (Array.isArray(parsed)) return parsed;
  const arr = parsed[key];
  if (Array.isArray(arr)) return arr;
  if (arr && typeof arr === 'object') return Object.values(arr);
  return [];
}

function emptySettingConfig(type: string) {
  if (type === DASHBOARD_SETTING_TYPE) {
    return { folders: [], dashboards: [] };
  }
  if (type === VIEW_MANAGER_SETTING_TYPE) {
    return { folders: [], views: [] };
  }
  return {};
}

async function updateApplicationSettingArray(
  models: any,
  type: string,
  configKey: string,
  operation: string,
  item: any,
  id: number | null,
) {
  const { application_settings } = models;
  const setting: any = await application_settings.findOne({ where: { type } });
  let config: any = emptySettingConfig(type);

  if (setting?.config) {
    const parsed = parseSettingConfig(setting.config);
    if (Array.isArray(parsed)) {
      // Migrate old flat-array format into the nested key
      config = { ...emptySettingConfig(type), [configKey]: parsed };
    } else if (parsed && typeof parsed === 'object') {
      config = { ...emptySettingConfig(type), ...parsed };
    }
  }

  let items = Array.isArray(config[configKey]) ? [...config[configKey]] : [];

  if (operation === 'CREATE' || operation === 'UPDATE') {
    const existing = items.find(
      (i: any) => i.name && i.name.toLowerCase() === item.name?.toLowerCase(),
    );
    if (existing && (operation === 'CREATE' || existing.id != id)) {
      throw new Error('An item with this name already exists.');
    }
  }

  if (operation === 'CREATE') {
    item.id = -Math.floor(Math.random() * 1000000) - 1; // Negative random ID
    item.created_at = new Date().toISOString();
    item.updated_at = new Date().toISOString();
    items.push(item);
  } else if (operation === 'UPDATE') {
    items = items.map((i: any) =>
      i.id == id ? { ...i, ...item, updated_at: new Date().toISOString() } : i,
    );
    item = items.find((i: any) => i.id == id) || item;
  } else if (operation === 'DELETE') {
    items = items.filter((i: any) => i.id != id);
    item = true;
  }

  config[configKey] = items;

  if (setting) {
    await setting.update({ config });
  } else {
    await application_settings.create({ type, config });
  }
  return item;
}

async function checkGlobalDuplicate(models: any, model: any, settingType: string, workspaceId: number, name: string, excludeId: number | null = null) {
  const trimmedName = name?.trim();
  if (!trimmedName) return;
  const existingCustom: any = await model.findOne({ where: { workspace_id: workspaceId, name: trimmedName } });
  if (existingCustom && (!excludeId || existingCustom.id != excludeId)) {
    throw new Error('An item with this name already exists.');
  }
  let actualSettingType = '';
  let configKey = '';
  if (settingType === 'default_dashboards') { actualSettingType = DASHBOARD_SETTING_TYPE; configKey = 'dashboards'; }
  else if (settingType === 'default_dashboard_folders') { actualSettingType = DASHBOARD_SETTING_TYPE; configKey = 'folders'; }
  else if (settingType === 'default_views') { actualSettingType = VIEW_MANAGER_SETTING_TYPE; configKey = 'views'; }
  else if (settingType === 'default_view_folders') { actualSettingType = VIEW_MANAGER_SETTING_TYPE; configKey = 'folders'; }

  if (actualSettingType && configKey) {
    const setting: any = await models.application_settings.findOne({ where: { type: actualSettingType } });
    if (setting && setting.config) {
      const parsed = typeof setting.config === 'string' ? JSON.parse(setting.config) : setting.config;
      let items: any[] = [];
      if (Array.isArray(parsed)) items = parsed;
      else if (parsed && parsed[configKey] && Array.isArray(parsed[configKey])) items = parsed[configKey];
      
      const existingDefault = items.find((i: any) => i.name && i.name.toLowerCase() === trimmedName.toLowerCase());
      if (existingDefault && (!excludeId || existingDefault.id != excludeId)) {
        throw new Error('An item with this name already exists.');
      }
    }
  }
}

const AnalyticsResolver = {
  Query: {
    historicalReports: async (_: any, { userId }: { userId: number }) => {
      try {
        return await fetchHistoricalDashboards(userId);
      } catch (error: any) {
        return {
          success: false,
          message: error.message,
          dashboards: [],
        };
      }
    },
    liveReports: async (_: any, { userId }: { userId: number }) => {
      try {
        return await fetchLiveDashboards(userId);
      } catch (error: any) {
        return {
          success: false,
          message: error.message,
          dashboards: [],
        };
      }
    },
    dashboardColumns: async (
      _: any,
      { dashboardId }: { dashboardId: number },
    ) => {
      try {
        return await fetchDashboardColumns(dashboardId);
      } catch (error: any) {
        return {
          success: false,
          message: error.message,
          columns: [],
        };
      }
    },
    allSupersetDashboards: async () => {
      try {
        return await fetchAllSupersetDashboards();
      } catch (error: any) {
        return {
          success: false,
          message: error.message,
          dashboards: [],
        };
      }
    },
    allGrafanaDashboards: async () => {
      try {
        return await fetchAllGrafanaDashboards();
      } catch (error: any) {
        return {
          success: false,
          message: error.message,
          dashboards: [],
        };
      }
    },
    liveReportEmbeddedUrl: async (
      _: any,
      { userId, dashboardId }: { userId: number; dashboardId: number },
    ) => {
      try {
        return await getLiveReportEmbeddedUrl(userId, dashboardId);
      } catch (error: any) {
        return {
          success: false,
          message: error.message,
        };
      }
    },

    // Dashboard Resolvers
    getDashboardSummary: async () => {
      try {
        const { agent_metadata } = sequelize.models;
        const totalAgentsCount = await agent_metadata.count();

        // Raw query for today's calls count against 'calls' table
        const [callCounts]: any[] = await sequelize.query(`
              SELECT COUNT(*) as callsToday, AVG(duration_seconds) as avgDuration 
              FROM calls 
              WHERE created_at >= CURDATE()
            `);
        const callsStats = callCounts[0] || { callsToday: 0, avgDuration: 0 };

        return {
          totalAgents: totalAgentsCount,
          activeCallsCount: 0, // Fill if LiveKit integrated later
          callsToday: callsStats.callsToday,
          averageDurationSeconds: callsStats.avgDuration || 0,
        };
      } catch (error: any) {
        console.error('getDashboardSummary error:', error);
        return {
          totalAgents: 0,
          activeCallsCount: 0,
          callsToday: 0,
          averageDurationSeconds: 0,
        };
      }
    },

    getActiveRooms: async () => {
      return []; // Requires RoomServiceClient integration
    },

    getCallHistory: async (
      _: any,
      { limit = 10, offset = 0 }: { limit: number; offset: number },
    ) => {
      try {
        const [calls] = await sequelize.query(
          `
              SELECT 
                id, room_id as roomName, caller_phone as callerPhone, 
                status, started_at as startTime, ended_at as endTime, 
                duration_seconds as duration, average_sentiment as sentimentScore
              FROM calls
              ORDER BY created_at DESC
              LIMIT :limit OFFSET :offset
            `,
          {
            replacements: { limit, offset },
          },
        );

        return calls.map((call: any) => ({
          ...call,
          duration: call.duration ? formatDuration(call.duration) : '00:00:00',
        }));
      } catch (error: any) {
        console.error('getCallHistory error:', error);
        return [];
      }
    },

    // Custom Dashboards, Folders & Views
    getDashboardFolders: async (
      _: any,
      {
        workspaceId,
        includeApplicationDefaults,
      }: { workspaceId: number; includeApplicationDefaults?: boolean },
      context: any,
    ) => {
      const {
        analytics_dashboard_folder,
        analytics_dashboard,
        application_settings,
      } = sequelize.models;
      // Default true so AgnoCon-Admin keeps current behavior unless opted out.
      const shouldIncludeApplicationDefaults =
        includeApplicationDefaults !== false;

      if (workspaceId === 0) {
        const setting: any = await application_settings.findOne({
          where: { type: DASHBOARD_SETTING_TYPE },
        });
        return getConfigArray(setting?.config, 'folders');
      }
      await enrichContextWithAccessScope(context, Number(workspaceId));

      let whereClause: any = { workspace_id: workspaceId };

      if (isScopeRestricted(context?.user, workspaceId)) {
        let dashboardWhere: any = { workspace_id: workspaceId };
        dashboardWhere = applyScopeIdFilter(
          dashboardWhere,
          'dashboards',
          context?.user,
        );
        const accessibleDashboards = await analytics_dashboard.findAll({
          where: dashboardWhere,
          attributes: ['folder_id'],
          raw: true,
        });
        const accessibleFolderIds = Array.from(
          new Set(
            accessibleDashboards
              .map((d: any) => d.folder_id)
              .filter((id) => id != null),
          ),
        );

        whereClause.id = { [Op.in]: accessibleFolderIds };
      }

      let results = await analytics_dashboard_folder.findAll({
        where: whereClause,
      });
      results = results.map((r: any) => (r.toJSON ? r.toJSON() : r));

      if (workspaceId !== 0 && shouldIncludeApplicationDefaults) {
        const setting: any = await application_settings.findOne({
          where: { type: DASHBOARD_SETTING_TYPE },
        });
        const parsed = getConfigArray(setting?.config, 'folders');
        if (parsed.length > 0) {
          results = [...parsed, ...results];
        }
      }
      return results;
    },
    getViewFolders: async (
      _: any,
      { workspaceId }: { workspaceId: number },
      context: any,
    ) => {
      const { analytics_view_folder, analytics_view, application_settings } =
        sequelize.models;
      if (workspaceId === 0) {
        const setting: any = await application_settings.findOne({
          where: { type: VIEW_MANAGER_SETTING_TYPE },
        });
        return getConfigArray(setting?.config, 'folders');
      }
      await enrichContextWithAccessScope(context, Number(workspaceId));

      let whereClause: any = { workspace_id: workspaceId };

      if (isScopeRestricted(context?.user, workspaceId)) {
        let viewWhere: any = { workspace_id: workspaceId };
        // viewWhere = applyScopeIdFilter(viewWhere, 'views', context?.user);
        const accessibleViews = await analytics_view.findAll({
          where: viewWhere,
          attributes: ['folder_id'],
          raw: true,
        });
        const accessibleFolderIds = Array.from(
          new Set(
            accessibleViews
              .map((v: any) => v.folder_id)
              .filter((id) => id != null),
          ),
        );

        whereClause.id = { [Op.in]: accessibleFolderIds };
      }

      let results = await analytics_view_folder.findAll({ where: whereClause });
      results = results.map((r: any) => (r.toJSON ? r.toJSON() : r));

      if (workspaceId !== 0) {
        const setting: any = await application_settings.findOne({
          where: { type: VIEW_MANAGER_SETTING_TYPE },
        });
        const parsed = getConfigArray(setting?.config, 'folders');
        if (parsed.length > 0) {
          results = [...parsed, ...results];
        }
      }
      return results;
    },
    getCustomDashboards: async (
      _: any,
      {
        workspaceId,
        strictScopeCheck,
        includeApplicationDefaults,
      }: {
        workspaceId: number;
        strictScopeCheck?: boolean;
        includeApplicationDefaults?: boolean;
      },
      context: any,
    ) => {
      const { analytics_dashboard, application_settings } = sequelize.models;
      // Default true so AgnoCon-Admin keeps current behavior unless opted out.
      const shouldIncludeApplicationDefaults =
        includeApplicationDefaults !== false;

      if (workspaceId === 0) {
        const setting: any = await application_settings.findOne({
          where: { type: DASHBOARD_SETTING_TYPE },
        });
        return getConfigArray(setting?.config, 'dashboards');
      }

      let userForScope = context?.user;
      if (strictScopeCheck && userForScope?.permissions) {
        userForScope = {
          ...userForScope,
          permissions: userForScope.permissions.map((bucket: any) => ({
            ...bucket,
            permissions: (bucket.permissions || []).filter(
              (p: string) =>
                ![
                  'all:manage_system',
                  'all:super_admin',
                  'delete_workspace',
                  'create_workspace_role',
                ].includes(p),
            ),
          })),
        };
      }

      await enrichContextWithAccessScope(
        { ...context, user: userForScope },
        Number(workspaceId),
      );

      if (
        strictScopeCheck &&
        (!userForScope?.accessScope?.scopeIds ||
          userForScope.accessScope.scopeIds.length === 0)
      ) {
        return [];
      }

      let whereClause: any = { workspace_id: workspaceId };
      const scopeWhere = applyScopeIdFilter(
        { ...whereClause },
        'dashboards',
        userForScope,
      );

      const { Op } = require('sequelize');

      let finalWhere: any = {};
      if (scopeWhere.id) {
        finalWhere = {
          workspace_id: workspaceId,
          [Op.or]: [
            { id: scopeWhere.id },
            ...(userForScope?.id ? [{ created_by: userForScope.id }] : []),
          ],
        };
      } else {
        finalWhere = scopeWhere;
      }

      if (userForScope?.id) {
        finalWhere = {
          [Op.and]: [
            finalWhere,
            {
              [Op.or]: [
                { created_by: userForScope.id },
                { visibility: 'public' },
              ],
            },
          ],
        };
      }

      whereClause = finalWhere;

      const dashboards = await analytics_dashboard.findAll({
        where: whereClause,
      });
      let results = dashboards.map((db: any) => ({
        ...db.toJSON(),
        widgets:
          typeof db.widgets === 'object' && db.widgets !== null
            ? JSON.stringify(db.widgets)
            : db.widgets,
      }));

      if (workspaceId !== 0 && shouldIncludeApplicationDefaults) {
        const setting: any = await application_settings.findOne({
          where: { type: DASHBOARD_SETTING_TYPE },
        });
        let parsed = getConfigArray(setting?.config, 'dashboards');
        if (parsed.length > 0) {
          const folders = getConfigArray(setting?.config, 'folders');
          let targetFolderId = -539568;
          const defaultFolder: any = folders.find(
            (f: any) => f.name === 'Default_CMS_Dashboard',
          );
          if (defaultFolder) targetFolderId = defaultFolder.id;

          parsed = parsed.map((p: any) => ({
            ...p,
            workspace_id: workspaceId,
            folder_id: targetFolderId,
            widgets:
              typeof p.widgets === 'object' && p.widgets !== null
                ? JSON.stringify(p.widgets)
                : p.widgets,
          }));
          results = [...parsed, ...results];
        }
      }
      return results;
    },
    getCustomDashboardById: async (_: any, { id }: { id: number }) => {
      if (id < 0) {
        const { application_settings } = sequelize.models;
        const setting: any = await application_settings.findOne({
          where: { type: DASHBOARD_SETTING_TYPE },
        });
        return getConfigArray(setting?.config, 'dashboards').find(
          (d: any) => d.id == id,
        );
      }
      const { analytics_dashboard } = sequelize.models;
      const db: any = await analytics_dashboard.findByPk(id);
      if (!db) return null;
      return {
        ...db.toJSON(),
        widgets:
          typeof db.widgets === 'object' && db.widgets !== null
            ? JSON.stringify(db.widgets)
            : db.widgets,
      };
    },
    getCustomViews: async (
      _: any,
      {
        workspaceId,
        dashboardId,
      }: { workspaceId: number; dashboardId?: number },
      context: any,
    ) => {
      const { analytics_view, analytics_dashboard, application_settings } =
        sequelize.models;
      if (workspaceId === 0) {
        const setting: any = await application_settings.findOne({
          where: { type: VIEW_MANAGER_SETTING_TYPE },
        });
        let results = getConfigArray(setting?.config, 'views');
        if (dashboardId) {
          const dbSetting: any = await application_settings.findOne({
            where: { type: DASHBOARD_SETTING_TYPE },
          });
          const dbs = getConfigArray(dbSetting?.config, 'dashboards');
          const db = dbs.find((d: any) => d.id == dashboardId);
          if (db) {
            const widgetsObj =
              typeof db.widgets === 'string'
                ? JSON.parse(db.widgets)
                : db.widgets;
            let viewIds: number[] = [];
            if (Array.isArray(widgetsObj)) {
              viewIds = widgetsObj
                .map((w: any) => parseInt(w.viewId))
                .filter((id: number) => !isNaN(id) && id > 0);
            } else if (widgetsObj && typeof widgetsObj === 'object') {
              const mapping = widgetsObj.mapping || widgetsObj;
              viewIds = Object.values(mapping)
                .map((id: any) => parseInt(id))
                .filter((id: number) => !isNaN(id) && id > 0);
            }
            if (viewIds.length > 0) {
              const extraViews = await analytics_view.findAll({
                where: { id: { [Op.in]: viewIds } },
              });
              const formattedExtraViews = extraViews.map((v: any) => ({
                ...v.toJSON(),
                measures:
                  typeof v.measures === 'object' && v.measures !== null
                    ? JSON.stringify(v.measures)
                    : v.measures,
              }));
              results = [...results, ...formattedExtraViews];
            }
          }
        }
        return results;
      }
      await enrichContextWithAccessScope(context, Number(workspaceId));

      let whereClause: any = { workspace_id: workspaceId };

      if (dashboardId) {
        let dbWhereClause: any = { workspace_id: workspaceId, id: dashboardId };
        const db: any = await analytics_dashboard.findOne({
          where: dbWhereClause,
        });

        if (db) {
          const widgetsObj =
            typeof db.widgets === 'string'
              ? JSON.parse(db.widgets)
              : db.widgets;
          let viewIds: number[] = [];
          if (Array.isArray(widgetsObj)) {
            viewIds = widgetsObj
              .map((w: any) => parseInt(w.viewId))
              .filter((id: number) => !isNaN(id) && id > 0);
          } else if (widgetsObj && typeof widgetsObj === 'object') {
            const mapping = widgetsObj.mapping || widgetsObj;
            viewIds = Object.values(mapping)
              .map((id: any) => parseInt(id))
              .filter((id: number) => !isNaN(id) && id > 0);
          }

          const scopeWhere: any = { workspace_id: workspaceId };

          if (scopeWhere.id) {
            whereClause = {
              workspace_id: workspaceId,
              [Op.or]: [
                { id: scopeWhere.id },
                ...(context?.user?.id ? [{ created_by: context.user.id }] : []),
                ...(viewIds.length > 0 ? [{ id: { [Op.in]: viewIds } }] : []),
              ],
            };
          } else {
            whereClause = scopeWhere;
            if (viewIds.length > 0) {
              whereClause = {
                [Op.and]: [scopeWhere, { id: { [Op.in]: viewIds } }],
              };
            }
          }
        } else {
          const scopeWhere: any = { workspace_id: workspaceId };

          if (scopeWhere.id) {
            whereClause = {
              workspace_id: workspaceId,
              [Op.or]: [
                { id: scopeWhere.id },
                ...(context?.user?.id ? [{ created_by: context.user.id }] : []),
              ],
            };
          } else {
            whereClause = scopeWhere;
          }
        }
      } else {
        const scopeWhere: any = { ...whereClause };

        if (scopeWhere.id) {
          whereClause = {
            workspace_id: workspaceId,
            [Op.or]: [
              { id: scopeWhere.id },
              ...(context?.user?.id ? [{ created_by: context.user.id }] : []),
            ],
          };
        } else {
          whereClause = scopeWhere;
        }
      }

      const views = await analytics_view.findAll({ where: whereClause });
      let results = views.map((v: any) => ({
        ...v.toJSON(),
        measures:
          typeof v.measures === 'object' && v.measures !== null
            ? JSON.stringify(v.measures)
            : v.measures,
      }));

      if (workspaceId !== 0) {
        const setting: any = await application_settings.findOne({
          where: { type: VIEW_MANAGER_SETTING_TYPE },
        });
        let parsed = getConfigArray(setting?.config, 'views');
        if (parsed.length > 0) {
          const foldersArray = getConfigArray(setting?.config, 'folders');
          let folderMap: any = {};
          const f1: any = foldersArray.find(
            (f: any) =>
              f.name?.toLowerCase() === 'default_cms_view_cc_summary',
          );
          const f2: any = foldersArray.find(
            (f: any) =>
              f.name?.toLowerCase() === 'default_cms_agent_cc_summary',
          );
          const f3: any = foldersArray.find(
            (f: any) =>
              f.name?.toLowerCase() === 'default_cms_skill_cc_summary',
          );
          if (f1) folderMap['-613941'] = f1.id;
          if (f2) folderMap['-889602'] = f2.id;
          if (f3) folderMap['-816831'] = f3.id;

          parsed = parsed.map((v: any) => ({
            ...v,
            workspace_id: workspaceId,
            folder_id:
              folderMap[v.folder_id] !== undefined
                ? folderMap[v.folder_id]
                : v.folder_id,
            measures:
              typeof v.measures === 'object' && v.measures !== null
                ? JSON.stringify(v.measures)
                : v.measures,
          }));
          results = [...parsed, ...results];
        }
      }
      return results;
    },
    getCustomViewById: async (_: any, { id }: { id: number }) => {
      if (id < 0) {
        const { application_settings } = sequelize.models;
        const setting: any = await application_settings.findOne({
          where: { type: VIEW_MANAGER_SETTING_TYPE },
        });
        return getConfigArray(setting?.config, 'views').find(
          (v: any) => v.id == id,
        );
      }
      const { analytics_view } = sequelize.models;
      const v: any = await analytics_view.findByPk(id);
      if (!v) return null;
      return {
        ...v.toJSON(),
        measures:
          typeof v.measures === 'object' && v.measures !== null
            ? JSON.stringify(v.measures)
            : v.measures,
      };
    },
  },
  Mutation: {
    getGuestToken: async (_: any, { input }: any, ctx: any) => {
      try {
        const { dashboardId, rls } = input;
        const userId = Number(ctx.user.id);
        const result = await generateSupersetGuestToken(
          dashboardId,
          userId,
          rls,
          Number(ctx.user.role_id),
        );
        return {
          success: true,
          guestToken: result.guestToken,
          uuid: result.uuid,
        };
      } catch (error: any) {
        return {
          success: false,
          message: error.message,
        };
      }
    },

    // Dashboard Folders

    createDashboardFolder: async (_: any, { input }: any, context: any) => {
      const { analytics_dashboard_folder } = sequelize.models;

      if (input.workspace_id === 0) {
        const uid = context?.user?.id || 1;
        return await updateApplicationSettingArray(
          sequelize.models,
          DASHBOARD_SETTING_TYPE,
          'folders',
          'CREATE',
          { ...input, created_by: uid, updated_by: uid },
          null,
        );
      }
      const userId = context?.user?.id || 1;
      input.name = input.name?.trim();
      await checkGlobalDuplicate(sequelize.models, sequelize.models.analytics_dashboard_folder, 'default_dashboard_folders', input.workspace_id, input.name);
      return await analytics_dashboard_folder.create({
        ...input,
        created_by: userId,
        updated_by: userId,
      });
    },
    updateDashboardFolder: async (_: any, { id, input }: any, context: any) => {
      if (id < 0) {
        return await updateApplicationSettingArray(
          sequelize.models,
          DASHBOARD_SETTING_TYPE,
          'folders',
          'UPDATE',
          input,
          id,
        );
      }
      const { analytics_dashboard_folder } = sequelize.models;
      const folder: any = await analytics_dashboard_folder.findByPk(id);
      if (!folder) throw new Error('Folder not found');
      
      input.name = input.name?.trim();
      await checkGlobalDuplicate(sequelize.models, sequelize.models.analytics_dashboard_folder, 'default_dashboard_folders', input.workspace_id, input.name, id);
      const userId = context?.user?.id || 1;
      return await folder.update({ ...input, updated_by: userId });
    },
    deleteDashboardFolder: async (_: any, { id }: { id: number }) => {
      if (id < 0) {
        return await updateApplicationSettingArray(
          sequelize.models,
          DASHBOARD_SETTING_TYPE,
          'folders',
          'DELETE',
          null,
          id,
        );
      }
      const { analytics_dashboard_folder, analytics_dashboard } =
        sequelize.models;
      // When deleting a folder, we update all its dashboards to have folder_id = null
      await analytics_dashboard.update(
        { folder_id: null },
        { where: { folder_id: id } },
      );
      const deleted = await analytics_dashboard_folder.destroy({
        where: { id },
      });
      return deleted > 0;
    },

    // Custom Dashboards
    createCustomDashboard: async (_: any, { input }: any, context: any) => {
      if (input.workspace_id === 0) {
        const uid = context?.user?.id || 1;
        return await updateApplicationSettingArray(
          sequelize.models,
          DASHBOARD_SETTING_TYPE,
          'dashboards',
          'CREATE',
          {
            ...input,
            created_by: uid,
            updated_by: uid,
            is_default: input.is_default !== undefined ? input.is_default : true,
            visibility: input.visibility || 'public',
          },
          null,
        );
      }
      const { analytics_dashboard } = sequelize.models;
      input.name = input.name?.trim();
      await checkGlobalDuplicate(sequelize.models, analytics_dashboard, 'default_dashboards', input.workspace_id, input.name);
      
      const userId = context?.user?.id || 1; // Fallback for testing
      if (input.is_default) {
        input.visibility = 'public';
        await analytics_dashboard.update(
          { is_default: false },
          { where: { workspace_id: input.workspace_id } },
        );
      }
      return await analytics_dashboard.create({
        ...input,
        created_by: userId,
        updated_by: userId,
      });
    },
    updateCustomDashboard: async (_: any, { id, input }: any, context: any) => {
      if (id < 0) {
        return await updateApplicationSettingArray(
          sequelize.models,
          DASHBOARD_SETTING_TYPE,
          'dashboards',
          'UPDATE',
          input,
          id,
        );
      }
      const { analytics_dashboard } = sequelize.models;
      const dashboard: any = await analytics_dashboard.findByPk(id);
      if (!dashboard) throw new Error('Dashboard not found');
      
      input.name = input.name?.trim();
      await checkGlobalDuplicate(sequelize.models, sequelize.models.analytics_dashboard, 'default_dashboards', input.workspace_id, input.name, id);
      const userId = context?.user?.id || 1; // Fallback for testing
      if (input.is_default) {
        input.visibility = 'public';
        await analytics_dashboard.update(
          { is_default: false },
          { where: { workspace_id: input.workspace_id } },
        );
      }
      return await dashboard.update({ ...input, updated_by: userId });
    },
    deleteCustomDashboard: async (_: any, { id }: { id: number }) => {
      if (id < 0) {
        return await updateApplicationSettingArray(
          sequelize.models,
          DASHBOARD_SETTING_TYPE,
          'dashboards',
          'DELETE',
          null,
          id,
        );
      }
      const { analytics_dashboard } = sequelize.models;
      const deleted = await analytics_dashboard.destroy({ where: { id } });
      return deleted > 0;
    },

    // View Folders
    createViewFolder: async (_: any, { input }: any, context: any) => {
      const { analytics_view_folder } = sequelize.models;

      if (input.workspace_id === 0) {
        const uid = context?.user?.id || 1;
        return await updateApplicationSettingArray(
          sequelize.models,
          VIEW_MANAGER_SETTING_TYPE,
          'folders',
          'CREATE',
          { ...input, created_by: uid, updated_by: uid },
          null,
        );
      }
      const userId = context?.user?.id || 1;
      input.name = input.name?.trim();
      await checkGlobalDuplicate(sequelize.models, sequelize.models.analytics_view_folder, 'default_view_folders', input.workspace_id, input.name);
      return await analytics_view_folder.create({
        ...input,
        created_by: userId,
        updated_by: userId,
      });
    },
    updateViewFolder: async (_: any, { id, input }: any, context: any) => {
      if (id < 0) {
        return await updateApplicationSettingArray(
          sequelize.models,
          VIEW_MANAGER_SETTING_TYPE,
          'folders',
          'UPDATE',
          input,
          id,
        );
      }
      const { analytics_view_folder } = sequelize.models;
      const folder: any = await analytics_view_folder.findByPk(id);
      if (!folder) throw new Error('Folder not found');
      
      input.name = input.name?.trim();
      await checkGlobalDuplicate(sequelize.models, sequelize.models.analytics_view_folder, 'default_view_folders', input.workspace_id, input.name, id);
      const userId = context?.user?.id || 1;
      return await folder.update({ ...input, updated_by: userId });
    },
    deleteViewFolder: async (_: any, { id }: { id: number }) => {
      if (id < 0) {
        return await updateApplicationSettingArray(
          sequelize.models,
          VIEW_MANAGER_SETTING_TYPE,
          'folders',
          'DELETE',
          null,
          id,
        );
      }
      const { analytics_view_folder, analytics_view } = sequelize.models;
      await analytics_view.update(
        { folder_id: null },
        { where: { folder_id: id } },
      );
      const deleted = await analytics_view_folder.destroy({ where: { id } });
      return deleted > 0;
    },

    // Custom Views
    createCustomView: async (_: any, { input }: any, context: any) => {
      if (input.workspace_id === 0) {
        const uid = context?.user?.id || 1;
        return await updateApplicationSettingArray(
          sequelize.models,
          VIEW_MANAGER_SETTING_TYPE,
          'views',
          'CREATE',
          { ...input, created_by: uid, updated_by: uid },
          null,
        );
      }
      const { analytics_view } = sequelize.models;
      input.name = input.name?.trim();
      await checkGlobalDuplicate(sequelize.models, analytics_view, 'default_views', input.workspace_id, input.name);
      
      const userId = context?.user?.id || 1;
      if (input.is_default) {
        // For custom views, there is no visibility column yet, but we maintain the pattern
        await analytics_view.update(
          { is_default: false },
          { where: { workspace_id: input.workspace_id } },
        );
      }
      return await analytics_view.create({
        ...input,
        created_by: userId,
        updated_by: userId,
      });
    },
    updateCustomView: async (_: any, { id, input }: any, context: any) => {
      if (id < 0) {
        return await updateApplicationSettingArray(
          sequelize.models,
          VIEW_MANAGER_SETTING_TYPE,
          'views',
          'UPDATE',
          input,
          id,
        );
      }
      const { analytics_view } = sequelize.models;
      const view: any = await analytics_view.findByPk(id);
      if (!view) throw new Error('View not found');
      
      input.name = input.name?.trim();
      await checkGlobalDuplicate(sequelize.models, sequelize.models.analytics_view, 'default_views', input.workspace_id, input.name, id);
      const userId = context?.user?.id || 1;
      if (input.is_default) {
        await analytics_view.update(
          { is_default: false },
          { where: { workspace_id: input.workspace_id } },
        );
      }
      return await view.update({ ...input, updated_by: userId });
    },
    deleteCustomView: async (_: any, { id }: { id: number }) => {
      if (id < 0) {
        return await updateApplicationSettingArray(
          sequelize.models,
          VIEW_MANAGER_SETTING_TYPE,
          'views',
          'DELETE',
          null,
          id,
        );
      }
      const { analytics_view } = sequelize.models;
      const deleted = await analytics_view.destroy({ where: { id } });
      return deleted > 0;
    },
  },
};

function formatDuration(seconds: number) {
  const h = Math.floor(seconds / 3600)
    .toString()
    .padStart(2, '0');
  const m = Math.floor((seconds % 3600) / 60)
    .toString()
    .padStart(2, '0');
  const s = (seconds % 60).toString().padStart(2, '0');
  return `${h}:${m}:${s}`;
}

export default AnalyticsResolver;
