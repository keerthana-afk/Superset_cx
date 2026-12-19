import { gql } from "@apollo/client";

export const GET_APPLICATIONS = gql`
  query GetApplications($limit: Int, $offset: Int, $searchText: String) {
    applications(limit: $limit, offset: $offset, searchText: $searchText) {
      totalCount
      list {
        id
        app_name
        routing_type
        application_url
        app_enabled
        od_middleware_id
        od_middleware_pool_id
        dnis
        flow_id
        version_id
        workflow_flow {
          flow_id
          flow_name
          status
        }
        workflow_version {
          version_id
          version_name
          is_current
        }
        created_at
        updated_at
      }
    }
  }
`;

export const GET_WORKFLOWS_FOR_APPS = gql`
  query GetWorkflowsForApps {
    getWorkflowsForApps {
      label
      value
    }
  }
`;

export const GET_WORKFLOW_VERSIONS_FOR_APPS = gql`
  query GetWorkflowVersionsForApps($flowId: Int!) {
    getWorkflowVersionsForApps(flowId: $flowId) {
      label
      value
      is_current
    }
  }
`;

export const CREATE_APPLICATION = gql`
  mutation CreateApplication(
    $app_name: String!
    $flow_id: Int
    $version_id: Int
    $routing_type: String
    $application_url: String
    $app_enabled: Boolean
    $od_middleware_id: Int
    $od_middleware_pool_id: String
    $dnis: JSON
  ) {
    createApplication(
      app_name: $app_name
      flow_id: $flow_id
      version_id: $version_id
      routing_type: $routing_type
      application_url: $application_url
      app_enabled: $app_enabled
      od_middleware_id: $od_middleware_id
      od_middleware_pool_id: $od_middleware_pool_id
      dnis: $dnis
    ) {
      success
      message
      id
    }
  }
`;

export const UPDATE_APPLICATION = gql`
  mutation UpdateApplication(
    $id: Int!
    $app_name: String
    $flow_id: Int
    $version_id: Int
    $routing_type: String
    $application_url: String
    $app_enabled: Boolean
    $od_middleware_id: Int
    $od_middleware_pool_id: String
    $dnis: JSON
  ) {
    updateApplication(
      id: $id
      app_name: $app_name
      flow_id: $flow_id
      version_id: $version_id
      routing_type: $routing_type
      application_url: $application_url
      app_enabled: $app_enabled
      od_middleware_id: $od_middleware_id
      od_middleware_pool_id: $od_middleware_pool_id
      dnis: $dnis
    ) {
      success
      message
      id
    }
  }
`;

export const DELETE_APPLICATION = gql`
  mutation DeleteApplication($id: Int!) {
    deleteApplication(id: $id) {
      success
      message
    }
  }
`;

export const SYNC_APP_TO_SERVER = gql`
  mutation SyncAppToServer($appId: Int!) {
    syncAppToServer(appId: $appId) { success message data }
  }
`;

export const PULL_FROM_APP_SERVER = gql`
  mutation PullFromAppServer($appId: Int!) {
    pullFromAppServer(appId: $appId) { success message data }
  }
`;

export const CHECK_APP_SERVER_STATUS = gql`
  mutation CheckAppServerStatus($appId: Int!) {
    checkAppServerStatus(appId: $appId) { success message data }
  }
`;

export const PUBLISH_FLOW_TO_APP_SERVER = gql`
  mutation PublishFlowToAppServer($appId: Int!) {
    publishFlowToAppServer(appId: $appId) { success message data }
  }
`;
