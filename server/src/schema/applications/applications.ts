import { gql } from "graphql-tag";

const ApplicationSchema = gql`
  directive @auth(requires: [String]!) on FIELD_DEFINITION

  type ApplicationWorkflowFlow {
    flow_id: ID!
    flow_name: String!
    status: String
  }

  type ApplicationWorkflowVersion {
    version_id: ID!
    version_name: String!
    is_current: Boolean
  }

  type Application {
    id: ID!
    app_name: String!
    flow_id: Int
    version_id: Int
    routing_type: String
    application_url: String
    app_enabled: Boolean
    od_middleware_id: Int
    od_middleware_pool_id: String
    dnis: JSON
    created_at: Date
    updated_at: Date
    workflow_flow: ApplicationWorkflowFlow
    workflow_version: ApplicationWorkflowVersion
  }

  type ApplicationsResult {
    totalCount: Int
    list: [Application]
  }

  type ApplicationApiResponse {
    success: Boolean!
    message: String
    id: Int
  }

  type AppServerSyncResponse {
    success: Boolean!
    message: String
    data: JSON
  }

  type WorkflowDropdownItem {
    label: String!
    value: Int!
  }

  type WorkflowVersionDropdownItem {
    label: String!
    value: Int!
    is_current: Boolean
  }

  # ── AgnoCon Middleware Compatibility Types ──
  type DigitalProfile {
    id: Int
    workspace_id: Int
    profile_name: String
    medium: String
    status: String
    whatsapp_business_account_id: String
    whatsapp_phone_number_id: String
    whatsapp_token: String
    instagram_app_id: String
    instagram_page_id: String
    instagram_access_token: String
    facebook_app_id: String
    facebook_page_id: String
    facebook_page_access_token: String
    facebook_verify_token: String
    telegram_bot_token: String
    telegram_bot_username: String
    telegramWebhookUrl: String
    sms_mode: String
    sms_host: String
    sms_port: String
    sms_username: String
    sms_password: String
    sms_short_codes: String
    sms_binding_ton: String
    sms_binding_npi: String
    sms_sender_ton: String
    sms_sender_npi: String
    sms_destination_ton: String
    sms_destination_npi: String
    sms_transport_protocol: String
    sms_bind_mode: String
    sms_address_range: String
    sms_system_type: String
    sms_service_type: String
    sms_data_coding: String
    sms_character_encoding: String
    sms_validity_type: String
    sms_max_validity_hours: String
    sms_supports_relative_validity: String
    created_on: String
    created_by: Int
    modified_on: String
    modified_by: Int
  }

  type InternalDialingApplicationType {
    app_id: Int
    workspace_id: Int
    app_name: String
    app_enabled: Boolean
    workflow_type_id: Int
    workflow_id: Int
    workflow_version_id: Int
    routing_type: String
    application_url: String
    config: JSON
    medium_type: String
    digital_profile_id: Int
    short_code: String
    created_at: String
    created_by: Int
    updated_at: String
    updated_by: Int
    workflow_type: WorkflowType
    workflow: WorkflowFlow
    workflow_version: WorkflowVersion
    digital_profile: DigitalProfile
  }

  type InternalDialingApplicationResponse {
    list: [InternalDialingApplicationType]
    total: Int!
  }

  type Query {
    applications(
      limit: Int
      offset: Int
      searchText: String
    ): ApplicationsResult @auth(requires: ["viewAuthProvider"])

    getWorkflowsForApps: [WorkflowDropdownItem] @auth(requires: ["viewAuthProvider"])

    getWorkflowVersionsForApps(flowId: Int!): [WorkflowVersionDropdownItem] @auth(requires: ["viewAuthProvider"])

    # AgnoCon-compatible aliases for middleware sync
    getAllInternalDialingApplications: InternalDialingApplicationResponse

    internalDialingApplications(
      workspaceId: Int
      limit: Int
      offset: Int
      searchText: String
      orderBy: String
    ): InternalDialingApplicationResponse
  }

  type Mutation {
    createApplication(
      app_name: String!
      flow_id: Int
      version_id: Int
      routing_type: String
      application_url: String
      app_enabled: Boolean
      od_middleware_id: Int
      od_middleware_pool_id: String
      dnis: JSON
    ): ApplicationApiResponse @auth(requires: ["createAuthProvider", "updateAuthProvider"])

    updateApplication(
      id: Int!
      app_name: String
      flow_id: Int
      version_id: Int
      routing_type: String
      application_url: String
      app_enabled: Boolean
      od_middleware_id: Int
      od_middleware_pool_id: String
      dnis: JSON
    ): ApplicationApiResponse @auth(requires: ["createAuthProvider", "updateAuthProvider"])

    deleteApplication(id: Int!): ApplicationApiResponse @auth(requires: ["createAuthProvider", "updateAuthProvider"])

    # App Server Sync actions
    syncAppToServer(appId: Int!): AppServerSyncResponse
    pullFromAppServer(appId: Int!): AppServerSyncResponse
    checkAppServerStatus(appId: Int!): AppServerSyncResponse
    publishFlowToAppServer(appId: Int!): AppServerSyncResponse
  }
`;

export default ApplicationSchema;
