import { DataTypes, Sequelize } from "sequelize";
import UserModel from "./user-management/users";
import RoleModel from "./user-management/roles";
import NotificationModel from "./notification-management/notifications";
import AuditLogModel from "./audit-management/audit-logs";

import AudioFilesModel from "./promotion-management/audio-files";
import LanguagesModel from "./promotion-management/languages";
import GeneralSettingsModel from "./general-settings";
import DashboardModel from "./dashboard-reports/dashboards";
import BiDashboardPolicyModel from "./dashboard-reports/bi-dashboard-policy";
import RoleDashboardModel from "./dashboard-reports/role-dashboards";
import ReportFolderModel from "./dashboard-reports/report-folders";
import RoleFolderModel from "./dashboard-reports/role-folders";
import FolderDashboardModel from "./dashboard-reports/folder-dashboards";

import AnalyticsDashboardFolderModel from "./analytics/analytics-dashboard-folder";
import AnalyticsDashboardModel from "./analytics/analytics-dashboard";
import AnalyticsViewFolderModel from "./analytics/analytics-view-folder";
import AnalyticsViewModel from "./analytics/analytics-view";
import ApplicationSettingsModel from "./analytics/application-settings";

import dotenv from "dotenv";
import SurveyResponseModel from "./ivr-models/survey-response";
import CallHistoryModel from "./ivr-models/call-history";
import AuthProvidersModel from "./authentication/auth_providers";
import CallSummaryModel from "./ivr-models/call-summary";
import MenuSummaryModel from "./ivr-models/menu-summary";
import SurveySummaryModel from "./ivr-models/survey-summary";
import DepartmentSummaryModel from "./ivr-models/department-summary";
import AudioGroupsModel from "./audio-groups/audio-groups";
import BlackList from "./ivr-models/black-list";


// ─── CX Designer — Voice Models ───────────────────────────────────────────────
// Workflows
import WorkflowTypeModel from "./cx-designer/workflows/workflow-type";
import WorkflowGroupModel from "./cx-designer/workflows/workflow-group";
import WorkflowFlowModel from "./cx-designer/workflows/workflow-flow";
import WorkflowVersionModel from "./cx-designer/workflows/workflow-version";
import WorkflowVersionMetaModel from "./cx-designer/workflows/workflow-version-meta";
import WorkflowPageModel from "./cx-designer/workflows/workflow-page";
import WorkflowNodeModel from "./cx-designer/workflows/workflow-node";
import WorkflowEdgeModel from "./cx-designer/workflows/workflow-edge";
import WorkflowGlobalsModel from "./cx-designer/workflows/workflow-globals";
import WorkflowVersionMetaDraftModel from "./cx-designer/workflows/workflow-version-meta-draft";
import WorkflowPageDraftModel from "./cx-designer/workflows/workflow-page-draft";
import WorkflowNodeDraftModel from "./cx-designer/workflows/workflow-node-draft";
import WorkflowEdgeDraftModel from "./cx-designer/workflows/workflow-edge-draft";
import WorkflowGlobalsDraftModel from "./cx-designer/workflows/workflow-globals-draft";
import WorkflowExecutionModel from "./cx-designer/workflows/workflow-execution";
// Node Config
import NodeDictionaryModel from "./cx-designer/node-config/node-dictionary";
import NodePropertyModel from "./cx-designer/node-config/node-property";
// Audio Prompts
import SystemAudioTypeModel from "./cx-designer/audio-prompts/system-audio-type";
// Skills
import SkillProfileModel from "./cx-designer/skills/skill-profile";
import SkillModel from "./cx-designer/skills/skill";
import AgentSkillMappingModel from "./cx-designer/skills/agent-skill-mapping";
import SkillGroupModel from "./cx-designer/skills/skill-group";
import SkillGroupSkillModel from "./cx-designer/skills/skill-group-skill";
// Callback
import CallbackModel from "./cx-designer/callback/callback";
// Templates & Tags
import TemplateTypeModel from "./templates/template-type";
import TemplateModel from "./templates/template";
import TemplateDetailModel from "./templates/template-detail";
import TagModel from "./templates/tag";
import EntityTagModel from "./templates/entity-tag";
import ApplicationModel from "./applications/application";
// ETL Scheduler
import EtlModels from "./etl/etl-models";

dotenv.config();

// Which SQL engine each connection should use.
// Accepted values: 'postgres' | 'mysql' | 'mssql'
// The two connections are configured independently so, e.g., the main
// app DB can run on Postgres while the IVR DB stays on MSSQL.
const DB_DIALECT = (process.env.DATABASE_DIALECT || "mssql")
  .trim()
  .toLowerCase() as "postgres" | "mysql" | "mssql";

const IVR_DB_DIALECT = (process.env.IVR_DATABASE_DIALECT || "mssql")
  .trim()
  .toLowerCase() as "postgres" | "mysql" | "mssql";

const DEFAULT_PORTS: Record<string, number> = {
  postgres: 5432,
  mysql: 3306,
  mssql: 1433,
};

// dialectOptions differ per driver: mssql (tedious) needs the `options`
// wrapper for encrypt/trustServerCertificate, mysql2 can take an `ssl` key,
// postgres (pg) can too. We only set what's needed to preserve prior
// behaviour for mssql and stay driver-default (no forced SSL) for the rest.
const buildDialectOptions = (dialect: string) => {
  if (dialect === "mssql") {
    return {
      options: {
        encrypt: false, // Set to true if the SQL Server requires encryption
        trustServerCertificate: true, // Needed for self-signed certificates
      },
    };
  }
  return {};
};

const sqlLogging =
  process.env.ENABLE_SQL_LOGGING === "true" ? console.log : false;

const sequelize = process.env.DATABASE_URL
  ? new Sequelize(process.env.DATABASE_URL, {
      dialect: DB_DIALECT,
      dialectOptions: buildDialectOptions(DB_DIALECT),
      logging: sqlLogging,
    })
  : new Sequelize(
      process.env.DATABASE_NAME || "",
      process.env.DATABASE_USER || "",
      process.env.DATABASE_PASSWORD || "",
      {
        dialect: DB_DIALECT,
        host: process.env.DATABASE_HOST,
        port: Number(process.env.DATABASE_PORT) || DEFAULT_PORTS[DB_DIALECT],
        dialectOptions: buildDialectOptions(DB_DIALECT),
        logging: sqlLogging,
      },
    );

const ivrSequelize = new Sequelize(
  process.env.IVR_DATABASE_NAME!,
  process.env.IVR_DATABASE_USER!,
  process.env.IVR_DATABASE_PASSWORD! || "admin123",
  {
    host: process.env.IVR_DATABASE_HOST,
    port:
      Number(process.env.IVR_DATABASE_PORT) || DEFAULT_PORTS[IVR_DB_DIALECT],
    dialect: IVR_DB_DIALECT,
    logging: sqlLogging,
    dialectOptions: buildDialectOptions(IVR_DB_DIALECT),
    timezone: "UTC",
  },
);

UserModel(sequelize);
RoleModel(sequelize);
NotificationModel(sequelize);
AuditLogModel(sequelize);

AudioFilesModel(sequelize);
LanguagesModel(sequelize);
GeneralSettingsModel(sequelize);
AuthProvidersModel(sequelize);
AudioGroupsModel(sequelize);
DashboardModel(sequelize);
BiDashboardPolicyModel(sequelize);
sequelize.define("bi_row_rule", {
  definition: { type: DataTypes.TEXT, allowNull: false },
}, { tableName: "bi_row_rules", timestamps: false });
RoleDashboardModel(sequelize);
ReportFolderModel(sequelize);
RoleFolderModel(sequelize);
// Existing installations may also have the earlier RLS storage format.
sequelize.define("legacy_bi_rule", {
  name: DataTypes.STRING(120), definition: DataTypes.TEXT,
}, { tableName: "bi_rls_rules", underscored: true });
sequelize.define("user_report_access", {
  user_id: { type: DataTypes.INTEGER, allowNull: false },
  folder_id: DataTypes.INTEGER,
  dashboard_id: DataTypes.INTEGER,
}, { tableName: "user_report_access", timestamps: false });
FolderDashboardModel(sequelize);

AnalyticsDashboardFolderModel(sequelize);
AnalyticsDashboardModel(sequelize);
AnalyticsViewFolderModel(sequelize);
AnalyticsViewModel(sequelize);
ApplicationSettingsModel(sequelize);


// ─── CX Designer Voice Models (all → coj_ivr Postgres) ───────────────────────
WorkflowTypeModel(sequelize);
WorkflowGroupModel(sequelize);
WorkflowFlowModel(sequelize);
WorkflowVersionModel(sequelize);
WorkflowVersionMetaModel(sequelize);
WorkflowPageModel(sequelize);
WorkflowNodeModel(sequelize);
WorkflowEdgeModel(sequelize);
WorkflowGlobalsModel(sequelize);
WorkflowVersionMetaDraftModel(sequelize);
WorkflowPageDraftModel(sequelize);
WorkflowNodeDraftModel(sequelize);
WorkflowEdgeDraftModel(sequelize);
WorkflowGlobalsDraftModel(sequelize);
WorkflowExecutionModel(sequelize);
NodeDictionaryModel(sequelize);
NodePropertyModel(sequelize);
SystemAudioTypeModel(sequelize);
SkillProfileModel(sequelize);
SkillModel(sequelize);
AgentSkillMappingModel(sequelize);
SkillGroupModel(sequelize);
SkillGroupSkillModel(sequelize);
CallbackModel(sequelize);
TemplateTypeModel(sequelize);
TemplateModel(sequelize);
TemplateDetailModel(sequelize);
TagModel(sequelize);
EntityTagModel(sequelize);
ApplicationModel(sequelize);
// ETL Scheduler metadata (etl_* tables in the primary DB)
EtlModels(sequelize);
// ─────────────────────────────────────────────────────────────────────────────

//IVR models (read-only MSSQL Avaya DB)
SurveyResponseModel(ivrSequelize);
CallHistoryModel(ivrSequelize);
CallSummaryModel(ivrSequelize);
MenuSummaryModel(ivrSequelize);
SurveySummaryModel(ivrSequelize);
DepartmentSummaryModel(ivrSequelize);
BlackList(ivrSequelize);

const models: any = sequelize.models;
const ivrModels: any = ivrSequelize.models;

Object.keys(models).forEach((key) => {
  if ("associate" in models[key]) {
    models[key].associate(models);
  }
});

sequelize
  .authenticate()
  .then(async () => {
    console.log(
      `[DB] Successfully connected to ${DB_DIALECT} primary database.`,
    );
    if (models.role_folder) await models.role_folder.sync();
    if (models.folder_dashboard) await models.folder_dashboard.sync();
  })
  .catch((err: any) =>
    console.error(
      `[DB] Primary database is not connected at ${process.env.DATABASE_HOST}:${process.env.DATABASE_PORT}. Table sync was not started. ${err?.message || err}`,
    ),
  );

export { sequelize, ivrSequelize, ivrModels };
export default models;
