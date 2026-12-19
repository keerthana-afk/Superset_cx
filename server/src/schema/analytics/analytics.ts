import { gql } from 'graphql-tag';

const AnalyticsSchema = gql`
  type ReportConfiguration {
    filter_by: String
    values: String
  }

  type Dashboard {
    dashboard_id: Int
    dashboard_name: String
    dashboard_type: String
    user_role: String
    isAvailable: Boolean
    uuid: String
    dataset_ids: [Int]
    report_configurations: [ReportConfiguration]
    grafana_uid: String
    url: String
  }

  type AnalyticsResponse {
    success: Boolean!
    dashboards: [Dashboard]
    userRole: String
    message: String
  }

  input RLSInput {
    clause: String!
    dataset: Int!
  }

  input GuestUserInput {
    username: String
    first_name: String
    last_name: String
  }

  input GuestTokenResourceInput {
    id: String!
    type: String!
  }

  input GuestTokenInput {
    userId: Int!
    dashboardId: Int!
    resources: [GuestTokenResourceInput]!
    rls: [RLSInput]
    user: GuestUserInput
  }

  type GuestTokenResponse {
    success: Boolean!
    guestToken: String
    uuid: String
    message: String
  }

  type DashboardColumnsResponse {
    success: Boolean!
    columns: [String]
    message: String
  }

  type DashboardSummary {
    totalAgents: Int
    activeCallsCount: Int
    callsToday: Int
    averageDurationSeconds: Float
  }

  type ActiveRoom {
    id: String
    name: String
    participants: Int
    status: String
    createdAt: String
  }

  type CallSession {
    id: ID
    roomName: String
    callerPhone: String
    status: String
    startTime: String
    endTime: String
    duration: String
    sentimentScore: Float
  }

  # Custom Dashboards, Folders & Views
  type DashboardFolder {
    id: Int!
    workspace_id: Int!
    name: String!
    description: String
    slide_timer_seconds: Int
    created_at: String
    updated_at: String
  }

  type CustomDashboard {
    id: Int!
    workspace_id: Int!
    folder_id: Int
    name: String!
    description: String
    layout_id: String!
    webhook_connector: Int
    hide_billboard: Boolean
    widgets: String
    is_default: Boolean
    visibility: String
    status: String
    created_at: String
    updated_at: String
  }

  type ViewFolder {
    id: Int!
    workspace_id: Int!
    name: String!
    description: String
    created_at: String
    updated_at: String
  }

  type CustomView {
    id: Int!
    workspace_id: Int!
    folder_id: Int
    name: String!
    description: String
    type_of_view: String!
    type_of_data: String!
    websocket_connector: Int
    campaign_id: String
    measures: String
    is_default: Boolean
    created_at: String
    updated_at: String
  }

  input DashboardFolderInput {
    workspace_id: Int!
    name: String!
    description: String
    slide_timer_seconds: Int
  }

  input CustomDashboardInput {
    workspace_id: Int!
    folder_id: Int
    name: String!
    description: String
    layout_id: String!
    webhook_connector: Int
    hide_billboard: Boolean
    widgets: String
    is_default: Boolean
    visibility: String
    status: String
  }

  input ViewFolderInput {
    workspace_id: Int!
    name: String!
    description: String
  }

  input CustomViewInput {
    workspace_id: Int!
    folder_id: Int
    name: String!
    description: String
    type_of_view: String!
    type_of_data: String!
    websocket_connector: Int
    campaign_id: String
    measures: String
    is_default: Boolean
  }

  extend type Query {
    historicalReports(userId: Int!): AnalyticsResponse @auth(requires: ["manageDashboardReports"])
    liveReports(userId: Int!): AnalyticsResponse @auth(requires: ["manageDashboardReports"])
    dashboardColumns(dashboardId: Int!): DashboardColumnsResponse @auth(requires: ["manageDashboardReports"])
    allSupersetDashboards: AnalyticsResponse @auth(requires: ["manageDashboardReports"])
    allGrafanaDashboards: AnalyticsResponse @auth(requires: ["manageDashboardReports"])
    liveReportEmbeddedUrl(userId: Int!, dashboardId: Int!): GuestTokenResponse @auth(requires: ["manageDashboardReports"])
    
    # New Dashboard Queries
    getDashboardSummary: DashboardSummary @auth(requires: ["manageDashboardReports"])
    getActiveRooms: [ActiveRoom] @auth(requires: ["manageDashboardReports"])
    getCallHistory(limit: Int, offset: Int): [CallSession] @auth(requires: ["manageDashboardReports"])

    # Custom Dashboards, Folders & Views
    getDashboardFolders(workspaceId: Int!, includeApplicationDefaults: Boolean): [DashboardFolder] @auth(requires: ["manageDashboardReports"])
    getViewFolders(workspaceId: Int!): [ViewFolder] @auth(requires: ["manageDashboardReports"])
    getCustomDashboards(workspaceId: Int!, strictScopeCheck: Boolean, includeApplicationDefaults: Boolean): [CustomDashboard] @auth(requires: ["manageDashboardReports"])
    getCustomDashboardById(id: Int!): CustomDashboard @auth(requires: ["manageDashboardReports"])
    getCustomViews(workspaceId: Int!, dashboardId: Int): [CustomView] @auth(requires: ["manageDashboardReports"])
    getCustomViewById(id: Int!): CustomView @auth(requires: ["manageDashboardReports"])
  }

  extend type Mutation {
    getGuestToken(input: GuestTokenInput!): GuestTokenResponse @auth(requires: ["manageDashboardReports"])
    
    # Dashboard Folders
    createDashboardFolder(input: DashboardFolderInput!): DashboardFolder @auth(requires: ["manageDashboardReports"])
    updateDashboardFolder(id: Int!, input: DashboardFolderInput!): DashboardFolder @auth(requires: ["manageDashboardReports"])
    deleteDashboardFolder(id: Int!): Boolean @auth(requires: ["manageDashboardReports"])

    # Custom Dashboards
    createCustomDashboard(input: CustomDashboardInput!): CustomDashboard @auth(requires: ["manageDashboardReports"])
    updateCustomDashboard(id: Int!, input: CustomDashboardInput!): CustomDashboard @auth(requires: ["manageDashboardReports"])
    deleteCustomDashboard(id: Int!): Boolean @auth(requires: ["manageDashboardReports"])

    # View Folders
    createViewFolder(input: ViewFolderInput!): ViewFolder @auth(requires: ["manageDashboardReports"])
    updateViewFolder(id: Int!, input: ViewFolderInput!): ViewFolder @auth(requires: ["manageDashboardReports"])
    deleteViewFolder(id: Int!): Boolean @auth(requires: ["manageDashboardReports"])

    # Custom Views
    createCustomView(input: CustomViewInput!): CustomView @auth(requires: ["manageDashboardReports"])
    updateCustomView(id: Int!, input: CustomViewInput!): CustomView @auth(requires: ["manageDashboardReports"])
    deleteCustomView(id: Int!): Boolean @auth(requires: ["manageDashboardReports"])
  }
`;

export default AnalyticsSchema;
