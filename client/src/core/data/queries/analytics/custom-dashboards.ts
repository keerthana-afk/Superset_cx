import { gql } from '@apollo/client';

export const GET_CUSTOM_DASHBOARDS = gql`
  query GetCustomDashboards($workspaceId: Int!) {
    getCustomDashboards(workspaceId: $workspaceId) {
      id
      workspace_id
      folder_id
      name
      description
      layout_id
      webhook_connector
      hide_billboard
      widgets
      is_default
      visibility
      status
      created_at
      updated_at
    }
  }
`;

export const GET_CUSTOM_DASHBOARD_BY_ID = gql`
  query GetCustomDashboardById($id: Int!) {
    getCustomDashboardById(id: $id) {
      id
      workspace_id
      folder_id
      name
      description
      layout_id
      webhook_connector
      hide_billboard
      widgets
      is_default
      visibility
      status
    }
  }
`;

export const CREATE_CUSTOM_DASHBOARD = gql`
  mutation CreateCustomDashboard($input: CustomDashboardInput!) {
    createCustomDashboard(input: $input) {
      id
      name
    }
  }
`;

export const UPDATE_CUSTOM_DASHBOARD = gql`
  mutation UpdateCustomDashboard($id: Int!, $input: CustomDashboardInput!) {
    updateCustomDashboard(id: $id, input: $input) {
      id
      name
    }
  }
`;

export const DELETE_CUSTOM_DASHBOARD = gql`
  mutation DeleteCustomDashboard($id: Int!) {
    deleteCustomDashboard(id: $id)
  }
`;

export const GET_DASHBOARD_FOLDERS = gql`
  query GetDashboardFolders($workspaceId: Int!) {
    getDashboardFolders(workspaceId: $workspaceId) {
      id
      workspace_id
      name
      description
      slide_timer_seconds
      created_at
      updated_at
    }
  }
`;

export const CREATE_DASHBOARD_FOLDER = gql`
  mutation CreateDashboardFolder($input: DashboardFolderInput!) {
    createDashboardFolder(input: $input) {
      id
      name
    }
  }
`;

export const UPDATE_DASHBOARD_FOLDER = gql`
  mutation UpdateDashboardFolder($id: Int!, $input: DashboardFolderInput!) {
    updateDashboardFolder(id: $id, input: $input) {
      id
      name
    }
  }
`;

export const DELETE_DASHBOARD_FOLDER = gql`
  mutation DeleteDashboardFolder($id: Int!) {
    deleteDashboardFolder(id: $id)
  }
`;

export const GET_CUSTOM_VIEWS = gql`
  query GetCustomViews($workspaceId: Int!, $dashboardId: Int) {
    getCustomViews(workspaceId: $workspaceId, dashboardId: $dashboardId) {
      id
      workspace_id
      folder_id
      name
      description
      type_of_view
      type_of_data
      websocket_connector
      campaign_id
      measures
      is_default
      created_at
      updated_at
    }
  }
`;

export const GET_CUSTOM_VIEW_BY_ID = gql`
  query GetCustomViewById($id: Int!) {
    getCustomViewById(id: $id) {
      id
      workspace_id
      folder_id
      name
      description
      type_of_view
      type_of_data
      websocket_connector
      campaign_id
      measures
      is_default
    }
  }
`;

export const CREATE_CUSTOM_VIEW = gql`
  mutation CreateCustomView($input: CustomViewInput!) {
    createCustomView(input: $input) {
      id
      name
    }
  }
`;

export const UPDATE_CUSTOM_VIEW = gql`
  mutation UpdateCustomView($id: Int!, $input: CustomViewInput!) {
    updateCustomView(id: $id, input: $input) {
      id
      name
    }
  }
`;

export const DELETE_CUSTOM_VIEW = gql`
  mutation DeleteCustomView($id: Int!) {
    deleteCustomView(id: $id)
  }
`;

export const GET_VIEW_FOLDERS = gql`
  query GetViewFolders($workspaceId: Int!) {
    getViewFolders(workspaceId: $workspaceId) {
      id
      workspace_id
      name
      description
      created_at
      updated_at
    }
  }
`;

export const CREATE_VIEW_FOLDER = gql`
  mutation CreateViewFolder($input: ViewFolderInput!) {
    createViewFolder(input: $input) {
      id
      name
    }
  }
`;

export const UPDATE_VIEW_FOLDER = gql`
  mutation UpdateViewFolder($id: Int!, $input: ViewFolderInput!) {
    updateViewFolder(id: $id, input: $input) {
      id
      name
    }
  }
`;

export const DELETE_VIEW_FOLDER = gql`
  mutation DeleteViewFolder($id: Int!) {
    deleteViewFolder(id: $id)
  }
`;
