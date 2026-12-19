import { gql } from "@apollo/client";

export const GET_REPORT_FOLDERS = gql`
  query GetReportFolders($searchText: String) {
    reportFolders(searchText: $searchText) {
      id
      name
      description
      color
      folder_type
      is_active
      dashboards_count
      created_at
      updated_at
      dashboards {
        id
        name
        description
        source
        dashboard_type
        external_id
        is_active
      }
    }
  }
`;

export const GET_MY_REPORT_FOLDERS = gql`
  query GetMyReportFolders($dashboardType: String) {
    myReportFolders(dashboardType: $dashboardType) {
      id
      name
      description
      color
      folder_type
      dashboards_count
      dashboards {
        id
        name
        description
        source
        dashboard_type
        external_id
        is_active
      }
    }
  }
`;

export const UPSERT_REPORT_FOLDER = gql`
  mutation UpsertReportFolder(
    $id: Int
    $name: String!
    $description: String
    $color: String
    $folder_type: String
    $is_active: Boolean
  ) {
    upsertReportFolder(
      id: $id
      name: $name
      description: $description
      color: $color
      folder_type: $folder_type
      is_active: $is_active
    ) {
      success
      message
      folder {
        id
        name
        description
        color
        folder_type
        is_active
      }
    }
  }
`;

export const DELETE_REPORT_FOLDER = gql`
  mutation DeleteReportFolder($id: Int!) {
    deleteReportFolder(id: $id) {
      success
      message
    }
  }
`;

export const SET_FOLDER_DASHBOARDS = gql`
  mutation SetFolderDashboards(
    $folder_id: Int!
    $dashboards: [FolderDashboardInput!]!
  ) {
    setFolderDashboards(folder_id: $folder_id, dashboards: $dashboards) {
      success
      message
      folder {
        id
        dashboards_count
        dashboards {
          id
          name
          external_id
          source
        }
      }
    }
  }
`;
