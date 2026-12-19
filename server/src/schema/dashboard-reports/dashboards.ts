import { gql } from "graphql-tag";

const DashboardReports = gql`
  directive @auth(requires: [String]!) on FIELD_DEFINITION
  scalar Date
  scalar JSON

  type Modifier {
    first_name: String
    last_name: String
  }

  type Dashboard {
    id: ID
    name: String
    description: String
    source: String # 'superset' | 'grafana'
    dashboard_type: String # 'live' | 'historical'
    external_id: String
    slug: String
    is_active: Boolean
    created_at: Date
    updated_at: Date
    created_by: Int
    updated_by: Int
    creator: Modifier
    updator: Modifier
    assigned_roles_count: Int
    allowed_domains: [String]
    embedded_uuid: String
    # Superset only: embed config exists in Superset (as of the last sync/save)
    embedding_enabled: Boolean
    # Superset only: embedding enabled AND at least one allowed domain —
    # only these dashboards can be opened by end users.
    embedding_ready: Boolean
  }

  # Result of Sync Catalog: dashboards upserted from Superset/Grafana, plus
  # catalog rows that no longer exist there (deleted / stale) = orphans.
  type DashboardCatalogSyncResult {
    dashboards: [Dashboard]!
    orphans: [Dashboard]!
    syncedSources: [String]!
    message: String
  }

  # Result of Reset Catalog. Folders (and which roles they are assigned to)
  # are kept; every dashboard, folder entry and individual assignment is removed.
  type DashboardCatalogResetResult {
    success: Boolean!
    message: String
    removedDashboards: Int
    removedRoleAssignments: Int
    removedFolderEntries: Int
    keptFolders: Int
    # Populated when resyncAfterReset = true
    sync: DashboardCatalogSyncResult
  }

  type DashboardResult {
    totalCount: Int
    dashboards: [Dashboard]
  }

  type MyDashboard {
    id: ID
    name: String
    description: String
    source: String
    dashboard_type: String
    filters: JSON
  }

  type RoleDashboard {
    id: ID
    role_id: Int
    dashboard_id: Int
    filters: JSON
    dashboard: Dashboard
  }

  type DashboardApiResponse {
    success: Boolean!
    message: String
  }

  type BulkEmbeddedConfigResult {
    success: Boolean!
    message: String
    updatedCount: Int
    failedDashboards: [String]
  }

  # Returned by dashboardEmbed — only one of the two branches is populated,
  # depending on the dashboard's source.
  type DashboardEmbedResponse {
    source: String! # 'superset' | 'grafana'
    # Superset
    supersetDomain: String
    dashboardUuid: String
    guestToken: String

    # Grafana
    embedUrl: String
  }

  type SupersetFilterOption {
    name: String!
    column: String!
    type: String
    values: [String]
  }

  type SupersetDashboardFiltersResult {
    filters: [SupersetFilterOption]
  }

  input DashboardFilterInput {
    filter_by: String!
    values: [String!]!
  }

  input RoleDashboardInput {
    dashboard_id: Int!
    filters: [DashboardFilterInput!]
  }

  type Query {
    # Admin: full catalog with pagination — for the "Manage Dashboards" screen
    dashboards(
      limit: Int
      offset: Int
      searchText: String
      source: String
      orderBy: String
      orderDirection: String
    ): DashboardResult
      @auth(
        requires: [
          "manageDashboardReports"
          "viewReportSettings"
          "createReportSettings"
          "updateReportSettings"
          "deleteReportSettings"
        ]
      )

    # End user: dashboards assigned to the current user's role, for the report viewer
    myDashboards(dashboardType: String): [MyDashboard]
      @auth(
        requires: [
          "viewDashboardReports"
          "viewHistoricalReports"
          "viewLiveReports"
        ]
      )

    # End user: mints a Superset guest token or a Grafana embed URL for one dashboard,
    # only if the caller's role has been granted access via role_dashboards.
    dashboardEmbed(dashboardId: Int!): DashboardEmbedResponse
      @auth(
        requires: [
          "viewDashboardReports"
          "viewHistoricalReports"
          "viewLiveReports"
        ]
      )

    # Admin: current dashboard assignment for a role, for the "Assign to Roles" screen
    roleDashboards(roleId: Int!): [RoleDashboard]
      @auth(
        requires: [
          "manageDashboardReports"
          "viewReportSettings"
          "createReportSettings"
          "updateReportSettings"
          "deleteReportSettings"
        ]
      )
    roleFolders(roleId: Int!): [Int]
      @auth(
        requires: [
          "manageDashboardReports"
          "viewReportSettings"
          "createReportSettings"
          "updateReportSettings"
          "deleteReportSettings"
        ]
      )

    # Admin: Fetch live dashboards from Superset and Grafana
    availableExternalDashboards: [Dashboard]
      @auth(
        requires: [
          "manageDashboardReports"
          "viewReportSettings"
          "createReportSettings"
          "updateReportSettings"
          "deleteReportSettings"
        ]
      )

    # Admin: Sync Catalog button — sync from Superset/Grafana and report orphans
    syncExternalDashboards: DashboardCatalogSyncResult
      @auth(
        requires: [
          "manageDashboardReports"
          "viewReportSettings"
          "createReportSettings"
          "updateReportSettings"
          "deleteReportSettings"
        ]
      )

    # Admin: Fetch native filter columns + values from a Superset dashboard
    supersetDashboardFilters(dashboardId: String!): SupersetDashboardFiltersResult
      @auth(
        requires: [
          "manageDashboardReports"
          "viewReportSettings"
          "createReportSettings"
          "updateReportSettings"
          "deleteReportSettings"
        ]
      )
  }

  type Mutation {
    upsertDashboard(
      id: Int
      name: String!
      description: String
      source: String!
      dashboard_type: String!
      external_id: String!
      slug: String
      is_active: Boolean
    ): DashboardApiResponse
      @auth(
        requires: [
          "manageDashboardReports"
          "createReportSettings"
          "updateReportSettings"
        ]
      )

    deleteDashboard(id: Int!): DashboardApiResponse
      @auth(
        requires: [
          "manageDashboardReports"
          "deleteReportSettings"
        ]
      )

    # Removes orphan catalog rows (deleted on Superset/Grafana) from this app's
    # catalog only, plus their role links and folder mappings.
    removeOrphanDashboards(ids: [Int!]!): DashboardApiResponse
      @auth(
        requires: [
          "manageDashboardReports"
          "deleteReportSettings"
        ]
      )

    # Reset Catalog — use when the Superset/Grafana instance changed.
    # Permanently deletes every catalog dashboard, every report inside folders
    # and every individual role assignment. Folder names (and their role
    # assignments) are kept. confirmText must be exactly "RESET".
    # source: "superset" | "grafana" | null (null = all sources).
    resetDashboardCatalog(
      confirmText: String!
      source: String
      resyncAfterReset: Boolean
    ): DashboardCatalogResetResult
      @auth(
        requires: [
          "manageDashboardReports"
          "deleteReportSettings"
        ]
      )

    # Replaces the full set of dashboards assigned to a role in one call.
    assignDashboardsToRole(
      roleId: Int!
      dashboards: [RoleDashboardInput!]!
      assignedFolders: [Int]
    ): DashboardApiResponse
      @auth(
        requires: [
          "manageDashboardReports"
          "updateReportSettings"
        ]
      )

    updateDashboardEmbeddedConfig(
      dashboardId: String!
      allowedDomains: [String]!
    ): DashboardApiResponse
      @auth(
        requires: [
          "manageDashboardReports"
          "updateReportSettings"
        ]
      )

    # Bulk variant — updates allowed_domains for multiple (or all) dashboards.
    # Always fetches the live dashboard list straight from Superset (not from local DB)
    # so stale records are never used as the source of truth.
    bulkUpdateDashboardEmbeddedConfig(
      dashboardIds: [String!]!
      allowedDomains: [String]!
    ): BulkEmbeddedConfigResult
      @auth(
        requires: [
          "manageDashboardReports"
          "updateReportSettings"
        ]
      )
  }
`;

export default DashboardReports;
