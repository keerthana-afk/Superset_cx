import usersResolver from "./user-management/users";
import authResolver from "./authentication/auth";
import rolesResolver from "./user-management/roles";
import dropdownResolver from "./seeds/dropdown-options";
import notificationsResolver from "./notification-management/notifications";
import auditLogsResolver from "./audit-management/audit-logs";
import audioFilesResolver from "./promotion-management/audio-files";
import languagesResolver from "./promotion-management/languages";
import generalSettingsResolver from "./general-settings";
import authProviderResolver from "./authentication/providers";
import identityProviderResolver from "./integrations/providers";
import trustStoreResolvers from "./integrations/trust-store";

import { GraphQLScalarType, Kind } from "graphql";

import audioGroupsResolver from "./audio-groups/audio-groups";

import dashboardReportsResolver from "./dashboard-reports/dashboards";
import reportFoldersResolver from "./dashboard-reports/report-folders";

// CX Designer — Voice
import workflowsResolver from "./cx-designer/workflows";
import skillsResolver from "./cx-designer/skills";
import cxDesignerResolver from "./cx-designer/cx-designer";
import templatesResolver from "./cx-designer/templates";
import templateDetailsResolver from "./cx-designer/template-details";
import tagResolver from "./common/tag";
import applicationsResolver from "./applications/applications";
import analyticsResolver from "./analytics/analytics.resolver";
import biStudioResolver from "./bi-studio/bi-studio";
import etlResolver from "./etl/etl";

const DateScalar = new GraphQLScalarType({
  name: "Date",
  description: "Custom scalar for Date type",
  serialize(value: unknown) {
    if (value instanceof Date) {
      return value.toISOString(); // Convert outgoing Date to ISO string
    }
    throw new Error("Invalid Date");
  },
  parseValue(value: unknown) {
    if (typeof value === "string") {
      return new Date(value); // Convert incoming string to Date
    }
    throw new Error("Invalid Date format");
  },
  parseLiteral(ast) {
    if (ast.kind === Kind.STRING) {
      return new Date(ast.value); // Convert AST string to Date
    }
    return null;
  },
});

const JSONScalar = new GraphQLScalarType({
  name: "JSON",
  description:
    "Arbitrary JSON scalar — used for JSONB fields (node configs, canvas data, globals)",
  serialize: (v) => v,
  parseValue: (v) => v,
  parseLiteral: (ast: any) => {
    // Inline JSON objects from literal queries
    if (ast.kind === Kind.STRING) {
      try {
        return JSON.parse(ast.value);
      } catch {
        return ast.value;
      }
    }
    return null;
  },
});
export default [
  { Date: DateScalar, JSON: JSONScalar },
  usersResolver,
  rolesResolver,
  authResolver,
  dropdownResolver,
  notificationsResolver,
  auditLogsResolver,
  audioFilesResolver,
  languagesResolver,

  generalSettingsResolver,
  authProviderResolver,
  identityProviderResolver,
  trustStoreResolvers,
  audioGroupsResolver,

  dashboardReportsResolver,
  reportFoldersResolver,
  // CX Designer — Voice
  workflowsResolver,
  skillsResolver,
  cxDesignerResolver,
  templatesResolver,
  templateDetailsResolver,
  tagResolver,
  applicationsResolver,
  analyticsResolver,
  biStudioResolver,
  etlResolver,
];
