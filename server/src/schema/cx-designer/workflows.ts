import { gql } from "graphql-tag";

/**
 * CX Designer — Voice Workflows GraphQL Schema
 * Covers: workflow_types, workflow_groups, workflow_flows, workflow_versions,
 *         workflow_pages, workflow_nodes, workflow_edges, workflow_globals
 */
const WorkflowSchema = gql`
  scalar Date
  scalar JSON

  # ─── Shared types ─────────────────────────────────────────────────
  type Modifier {
    first_name: String
    last_name: String
  }

  type ApiResponse {
    success: Boolean!
    message: String
    warning: String
    id: Int
  }

  input ApiTestInput {
    url: String!
    method: String!
    headers: JSON
    bodyType: String
    body: String
    bodyFields: JSON
  }

  type ApiTestResponse {
    status: Int!
    statusText: String
    data: JSON
    headers: JSON
  }

  # ─── Conversation Preview (test-chat) Executions ──────────────────
  type WorkflowExecution {
    id: ID!
    flow_id: Int!
    flow_version: String
    session_id: String
    visitor_id: String
    conversation_id: String
    status: String
    current_page: String
    current_node: JSON
    waiting_for_input: Boolean
    path: JSON
    created_at: Date
    updated_at: Date
  }

  # ─── Workflow Types (Voice / Chat / Email) ────────────────────────
  type WorkflowType {
    id: ID!
    name: String!
    created_at: Date
  }

  # ─── Workflow Groups (folder concept) ─────────────────────────────
  type WorkflowGroup {
    id: ID!
    name: String!
    workflow_count: Int
    created_at: Date
    updated_at: Date
    created_by: Int
    updated_by: Int
    creator: Modifier
    updator: Modifier
  }

  type WorkflowGroupResult {
    totalCount: Int
    workflowGroups: [WorkflowGroup]
  }

  # ─── Workflow Flows ───────────────────────────────────────────────
  type WorkflowFlow {
    flow_id: ID!
    flow_name: String!
    group_id: Int
    workflow_type_id: Int
    status: String
    workspace_id: Int
    created_at: Date
    updated_at: Date
    created_by: Int
    updated_by: Int
    group: WorkflowGroup
    workflow_type: WorkflowType
    creator: Modifier
    updator: Modifier
    current_version: WorkflowVersion
    version: WorkflowVersion
    is_mapped: Boolean
  }

  type WorkflowFlowResult {
    totalCount: Int
    workflowFlows: [WorkflowFlow]
  }

  # ─── Workflow Versions ────────────────────────────────────────────
  type WorkflowVersion {
    version_id: ID!
    flow_id_pk: Int!
    version_name: String!
    json_data: JSON
    ivr_json: JSON
    is_current: Boolean
    status: String
    workspace_id: Int
    created_at: Date
    updated_at: Date
    created_by: Int
    updated_by: Int
  }

  type WorkflowVersionResult {
    totalCount: Int
    versions: [WorkflowVersion]
  }

  # ─── Workflow Pages ───────────────────────────────────────────────
  type WorkflowPage {
    id: ID!
    page_uuid: String!
    page_name: String!
    page_meta: JSON
    flow_id: Int!
    version_id: Int!
    created_at: Date
    updated_at: Date
  }

  # ─── Workflow Nodes ───────────────────────────────────────────────
  type WorkflowNode {
    id: ID!
    node_uuid: String!
    node_name: String!
    node_json: JSON
    page_id: Int!
    flow_id: Int!
    version_id: Int!
    created_at: Date
    updated_at: Date
  }

  # ─── Workflow Edges ───────────────────────────────────────────────
  type WorkflowEdge {
    id: ID!
    edge_uuid: String!
    edge_label: String
    edge_json: JSON
    page_id: Int!
    flow_id: Int!
    version_id: Int!
    created_at: Date
    updated_at: Date
  }

  # ─── Workflow Globals ─────────────────────────────────────────────
  type WorkflowGlobals {
    id: ID!
    flow_id: Int!
    version_id: Int!
    globals_json: JSON
    created_at: Date
  }

  # ─── Canvas (full page canvas: nodes + edges + globals) ──────────
  type WorkflowCanvas {
    pages: [WorkflowPage]
    nodes: [WorkflowNode]
    edges: [WorkflowEdge]
    globals: WorkflowGlobals
  }

  # ─── Draft tables (autosave while editing, pre-publish) ───────────
  # Backed by workflow_pages_draft / workflow_nodes_draft /
  # workflow_edges_draft / workflow_globals_draft / workflow_version_meta_draft
  type WorkflowNodeDraft {
    id: ID!
    node_uuid: String!
    node_name: String
    node_json: JSON
    page_id: Int!
    flow_id: Int!
    version_id: Int!
  }

  type WorkflowEdgeDraft {
    id: ID!
    edge_uuid: String!
    edge_label: String
    edge_json: JSON
    page_id: Int!
    flow_id: Int!
    version_id: Int!
  }

  type WorkflowPageDraft {
    id: ID!
    page_uuid: String!
    page_name: String!
    page_meta: JSON
    flow_id: Int!
    version_id: Int!
    nodes: [WorkflowNodeDraft]
    edges: [WorkflowEdgeDraft]
  }

  type GetWorkflowPage {
    page: JSON
    nodes: JSON
    edges: JSON
  }

  type ImportWorkflowDraftResponse {
    success: Boolean!
    message: String
    pages: JSON
    version_meta: JSON
  }

  # ─── Queries ──────────────────────────────────────────────────────
  type Query {
    workflowTypes: [WorkflowType]

    workflowGroups(
      limit: Int
      offset: Int
      searchText: String
      orderBy: String
      orderDirection: String
    ): WorkflowGroupResult

    workflowFlows(
      limit: Int
      offset: Int
      searchText: String
      groupId: Int
      status: String
      orderBy: String
      orderDirection: String
    ): WorkflowFlowResult

    workflowFlow(flowId: Int!): WorkflowFlow

    # AgnoCon-compatible alias — same query name and signature as AgnoCon middleware
    workFlowById(flow_id: Int!, version_id: Int): WorkflowFlow

    workflowVersions(flowId: Int!): WorkflowVersionResult

    workflowVersion(versionId: Int!): WorkflowVersion

    workflowCanvas(flowId: Int!, versionId: Int!): WorkflowCanvas

    # Single page + its nodes/edges, read from the *_draft tables
    # (the in-progress, unpublished working copy of the canvas)
    workflowPage(flowId: Int!, versionId: Int!, pageId: Int!): WorkflowPageDraft

    getWorkflowPage(
      flow_id: ID!
      version_id: ID!
      page_uuid: String!
      mode: String
    ): GetWorkflowPage

    getExecution(id: Int!): WorkflowExecution

    listExecutions(flowId: Int!, limit: Int, offset: Int): [WorkflowExecution]
  }

  # ─── Mutations ────────────────────────────────────────────────────
  type Mutation {
    # Workflow Groups
    upsertWorkflowGroup(id: Int, name: String!): ApiResponse
    deleteWorkflowGroup(id: ID!): ApiResponse

    # Workflow Flows
    upsertWorkflowFlow(
      flowId: Int
      flowName: String!
      groupId: Int
      workflowTypeId: Int
      status: String
    ): ApiResponse

    deleteWorkflowFlow(flowId: ID!): ApiResponse

    # Workflow Versions
    createWorkflowVersion(
      flowId: Int!
      versionName: String!
      jsonData: JSON
      ivrJson: JSON
    ): ApiResponse

    publishWorkflowVersion(versionId: Int!): ApiResponse

    archiveWorkflowVersion(versionId: Int!): ApiResponse

    # Save entire canvas (pages + nodes + edges + globals)
    saveWorkflowCanvas(
      flowId: Int!
      versionId: Int!
      pages: JSON!
      nodes: JSON!
      edges: JSON!
      globalsJson: JSON
    ): ApiResponse

    # ── Draft autosave (fine-grained, fired on every canvas edit) ───
    saveNodeDraft(
      flowId: Int!
      versionId: Int!
      pageId: Int!
      nodeUuid: String!
      nodeName: String
      nodeJson: JSON
    ): ApiResponse

    deleteNodeDraft(
      flowId: Int!
      versionId: Int!
      nodeUuid: String!
    ): ApiResponse

    saveEdgeDraft(
      flowId: Int!
      versionId: Int!
      pageId: Int!
      edgeUuid: String!
      edgeLabel: String
      edgeJson: JSON
    ): ApiResponse

    deleteEdgeDraft(
      flowId: Int!
      versionId: Int!
      edgeUuid: String!
    ): ApiResponse

    createDraftPage(
      flowId: Int!
      versionId: Int!
      pageName: String!
      pageMeta: JSON
    ): ApiResponse

    deleteDraftPage(flowId: Int!, versionId: Int!, pageId: Int!): ApiResponse

    savePageDraft(
      flowId: Int!
      versionId: Int!
      pageId: Int!
      pageName: String
      pageMeta: JSON
    ): ApiResponse

    saveGlobalsDraft(
      flowId: Int!
      versionId: Int!
      globalsJson: JSON
    ): ApiResponse

    saveVersionMetaDraft(versionId: Int!, metaJson: JSON): ApiResponse

    saveWorkflow(
      flow_id: ID!
      version_id: ID!
      status: String
      is_current: Boolean
      ivr_json: JSON
    ): ApiResponse

    syncWorkflowDraft(
      flow_id: ID!
      version_id: ID!
      json_data: JSON!
    ): ImportWorkflowDraftResponse

    importWorkflowDraft(
      flowId: Int!
      versionId: Int!
      importData: JSON!
    ): ImportWorkflowDraftResponse

    testApiNode(input: ApiTestInput!): ApiTestResponse

    duplicateWorkflowVersion(
      flow_id: Int!
      source_version_id: Int!
      new_version_name: String!
    ): ApiResponse

    copyWorkflow(
      source_flow_id: Int!
      source_version_id: Int!
      new_flow_name: String!
      group_id: Int
    ): ApiResponse

    createExecution(
      flow_id: Int!
      session_id: String!
      visitor_id: String
      conversation_id: String
      status: String
    ): WorkflowExecution

    updateExecution(
      id: Int!
      session_id: String
      visitor_id: String
      conversation_id: String
      path: JSON
      current_node: JSON
      waiting_for_input: Boolean
      current_page: String
      status: String
    ): WorkflowExecution
  }
`;

export default WorkflowSchema;
