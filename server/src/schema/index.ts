import UsersSchema from "./user-management/users";
import AuthSchema from "./authentication/auth";
import rolesSchema from "./user-management/roles";
import dropdownSchema from "./seeds/dropdown-options";
import notificationSchema from "./notification-management/notifications";
import auditLogSchema from "./audit-management/audit-logs";
import audioFileSchema from "./promotion-management/audio-files";
import languageSchema from "./promotion-management/languages";

import GeneralSettingsSchema from "./general-settings";
import authProviderSchema from "./authentication/providers";
import identityProviderSchema from "./integrations/providers";
import trustStoreSchema from "./integrations/trust-store";

import AudioGroupSchema from "./audio-groups/audio-groups";

import DashboardReportsSchema from "./dashboard-reports/dashboards";
import ReportFoldersSchema from "./dashboard-reports/report-folders";

// CX Designer — Voice
import WorkflowSchema from "./cx-designer/workflows";
import SkillsSchema from "./cx-designer/skills";
import CxDesignerSchema from "./cx-designer/cx-designer";
import TemplatesSchema from "./cx-designer/templates";
import TemplateDetailsSchema from "./cx-designer/template-details";
import TagSchema from "./common/tag";
import ApplicationSchema from "./applications/applications";
import AnalyticsSchema from "./analytics/analytics";
import BiStudioSchema from "./bi-studio/bi-studio";
import EtlSchema from "./etl/etl";

export default [
  UsersSchema,
  rolesSchema,
  AuthSchema,
  dropdownSchema,
  notificationSchema,
  auditLogSchema,
  audioFileSchema,
  languageSchema,

  GeneralSettingsSchema,
  authProviderSchema,
  identityProviderSchema,
  trustStoreSchema,

  AudioGroupSchema,

  DashboardReportsSchema,
  ReportFoldersSchema,
  // CX Designer — Voice
  WorkflowSchema,
  SkillsSchema,
  CxDesignerSchema,
  TemplatesSchema,
  TemplateDetailsSchema,
  TagSchema,
  ApplicationSchema,
  AnalyticsSchema,
  BiStudioSchema,
  EtlSchema,
];
