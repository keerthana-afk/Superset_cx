import { gql } from "graphql-tag";

/**
 * CX BI Studio — Superset as a headless engine behind CX auth.
 * View  = viewDashboardReports | manageDashboardReports
 * Build = manageDashboardReports
 */
const BiStudioSchema = gql`
  directive @auth(requires: [String]!) on FIELD_DEFINITION
  scalar JSON

  type BiDashboardRole {
    id: Int!
    name: String!
  }

  type BiDashboardRoleGrant {
    roleId: Int!
    canFilter: Boolean!
    canDownload: Boolean!
  }

  input BiDashboardRoleGrantInput {
    roleId: Int!
    canFilter: Boolean!
    canDownload: Boolean!
  }

  type BiDashboardPermissions {
    restricted: Boolean!
    grants: [BiDashboardRoleGrant!]!
    roles: [BiDashboardRole!]!
  }

  extend type Query {
    biRowRules: JSON! @auth(requires: ["manageDashboardReports"])
    biUserReports(userId: Int): JSON! @auth(requires: ["manageDashboardReports"])
    biStatus: JSON @auth(requires: ["viewDashboardReports", "manageDashboardReports"])

    # Data sources
    biDatabases: JSON @auth(requires: ["manageDashboardReports"])
    biDatabaseSchemas(databaseId: Int!): [String] @auth(requires: ["manageDashboardReports"])
    biDatabaseTables(databaseId: Int!, schema: String!): JSON @auth(requires: ["manageDashboardReports"])

    # Datasets
    biDatasets(search: String, page: Int, pageSize: Int): JSON @auth(requires: ["manageDashboardReports"])
    biDataset(id: Int!): JSON @auth(requires: ["manageDashboardReports"])

    # Charts
    biCharts(search: String, datasetId: Int, page: Int, pageSize: Int): JSON @auth(requires: ["manageDashboardReports"])
    biChart(id: Int!): JSON @auth(requires: ["manageDashboardReports"])

    # Dashboards (viewers see published ones only)
    biDashboards(search: String, page: Int, pageSize: Int, publishedOnly: Boolean): JSON @auth(requires: ["viewDashboardReports", "manageDashboardReports"])
    biDashboard(id: Int!): JSON @auth(requires: ["viewDashboardReports", "manageDashboardReports"])
    # Historical Report page: dashboards grouped by Report Settings folders
    biReportFolders: JSON @auth(requires: ["viewDashboardReports", "manageDashboardReports"])
    biDashboardChartData(dashboardId: Int!, chartId: Int!, filters: JSON): JSON @auth(requires: ["viewDashboardReports", "manageDashboardReports"])
    biDashboardFilterValues(dashboardId: Int!, filterId: String!, search: String): JSON @auth(requires: ["viewDashboardReports", "manageDashboardReports"])
    biDashboardChartCsv(dashboardId: Int!, chartId: Int!, filters: JSON): String! @auth(requires: ["viewDashboardReports", "manageDashboardReports"])
    biDashboardPermissions(id: Int!): BiDashboardPermissions! @auth(requires: ["manageDashboardReports"])
    biChartData(chartId: Int!, filters: JSON): JSON @auth(requires: ["manageDashboardReports"])

    # Superset metadata connection (admin only)
    biMetaConfig: JSON @auth(requires: ["updateGeneralSettings"])
    biMetaMigrationStatus: JSON @auth(requires: ["updateGeneralSettings"])
  }

  extend type Mutation {
    biSaveRowRule(id: Int, input: JSON!): Boolean! @auth(requires: ["manageDashboardReports"])
    biSaveUserReports(userId: Int!, folders: [Int!]!, dashboards: [Int!]!): Boolean! @auth(requires: ["manageDashboardReports"])
    biDeleteRowRule(id: Int!): Boolean! @auth(requires: ["manageDashboardReports"])
    biTestDatabase(input: JSON!): JSON @auth(requires: ["manageDashboardReports"])
    biSaveDatabase(id: Int, input: JSON!): JSON @auth(requires: ["manageDashboardReports"])
    biDeleteDatabase(id: Int!): Boolean @auth(requires: ["manageDashboardReports"])

    biSaveDataset(id: Int, input: JSON!): JSON @auth(requires: ["manageDashboardReports"])
    biRefreshDataset(id: Int!): Boolean @auth(requires: ["manageDashboardReports"])
    biDeleteDataset(id: Int!): Boolean @auth(requires: ["manageDashboardReports"])

    biRunSql(databaseId: Int!, sql: String!, schema: String, limit: Int): JSON @auth(requires: ["manageDashboardReports"])

    biPreviewChart(spec: JSON!): JSON @auth(requires: ["manageDashboardReports"])
    biSaveChart(id: Int, input: JSON!): JSON @auth(requires: ["manageDashboardReports"])
    biDeleteChart(id: Int!): Boolean @auth(requires: ["manageDashboardReports"])

    biSaveDashboard(id: Int, input: JSON!): JSON @auth(requires: ["manageDashboardReports"])
    biDeleteDashboard(id: Int!): Boolean @auth(requires: ["manageDashboardReports"])
    biSaveDashboardPermissions(id: Int!, restricted: Boolean!, grants: [BiDashboardRoleGrantInput!]!): Boolean! @auth(requires: ["manageDashboardReports"])

    # Superset metadata connection (admin only)
    biSaveMetaConfig(input: JSON!): JSON @auth(requires: ["updateGeneralSettings"])
    biTestMetaDb(input: JSON!): JSON @auth(requires: ["updateGeneralSettings"])
    biTestMetaRedis(input: JSON!): JSON @auth(requires: ["updateGeneralSettings"])
    biApplyMetaConfig: JSON @auth(requires: ["updateGeneralSettings"])
    biStartMetaMigration(input: JSON!): JSON @auth(requires: ["updateGeneralSettings"])
    biResetMetaConfig: JSON @auth(requires: ["updateGeneralSettings"])

    # Import / export (Superset ZIP bundles). kind: dashboard | chart | dataset | database
    biExportAssets(kind: String!, ids: [Int!]!): JSON @auth(requires: ["manageDashboardReports"])
    biImportAssets(kind: String!, input: JSON!): JSON @auth(requires: ["manageDashboardReports"])
  }
`;

export default BiStudioSchema;
