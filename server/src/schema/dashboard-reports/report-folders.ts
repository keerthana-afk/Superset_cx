import { gql } from "graphql-tag";

const ReportFoldersSchema = gql`
  directive @auth(requires: [String]!) on FIELD_DEFINITION
  scalar Date
  scalar JSON

  type FolderDashboardEntry {
    external_id: String!
    source: String!
    sort_order: Int
    # Resolved dashboard details (joined from dashboards table at query time)
    id: ID
    name: String
    description: String
    dashboard_type: String
    is_active: Boolean
    slug: String
    embedded_uuid: String
  }

  type ReportFolder {
    id: ID
    name: String!
    description: String
    color: String
    folder_type: String
    is_active: Boolean
    created_at: Date
    updated_at: Date
    created_by: Int
    updated_by: Int
    # Dashboards in this folder, resolved via folder_dashboards pivot (external_id JOIN)
    dashboards: [FolderDashboardEntry]
    dashboards_count: Int
  }

  type ReportFolderApiResponse {
    success: Boolean!
    message: String
    folder: ReportFolder
  }

  input FolderDashboardInput {
    external_id: String!
    source: String!
    sort_order: Int
  }

  extend type Query {
    # Admin: All report folders for Report Settings management
    reportFolders(searchText: String): [ReportFolder]
      @auth(
        requires: [
          "manageDashboardReports"
          "viewReportSettings"
          "createReportSettings"
          "updateReportSettings"
          "deleteReportSettings"
        ]
      )

    # End user: Folders containing dashboards assigned to current user's role
    myReportFolders(dashboardType: String): [ReportFolder]
      @auth(
        requires: [
          "viewDashboardReports"
          "viewHistoricalReports"
          "viewLiveReports"
        ]
      )
  }

  extend type Mutation {
    upsertReportFolder(
      id: Int
      name: String!
      description: String
      color: String
      folder_type: String
      is_active: Boolean
    ): ReportFolderApiResponse
      @auth(
        requires: [
          "manageDashboardReports"
          "createReportSettings"
          "updateReportSettings"
        ]
      )

    # Replaces the full set of dashboards for a folder (by external_id, sync-stable)
    setFolderDashboards(
      folder_id: Int!
      dashboards: [FolderDashboardInput!]!
    ): ReportFolderApiResponse
      @auth(
        requires: [
          "manageDashboardReports"
          "updateReportSettings"
        ]
      )

    deleteReportFolder(id: Int!): ReportFolderApiResponse
      @auth(
        requires: [
          "manageDashboardReports"
          "deleteReportSettings"
        ]
      )
  }
`;

export default ReportFoldersSchema;
