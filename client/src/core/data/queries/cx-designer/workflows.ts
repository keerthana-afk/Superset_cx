import { gql } from "@apollo/client";

// ─── Workflow Types ────────────────────────────────────────────────
export const GET_WORKFLOW_TYPES = gql`
  query GetWorkflowTypes {
    workflowTypes {
      id
      name
    }
  }
`;

// ─── Workflow Groups ───────────────────────────────────────────────
export const GET_WORKFLOW_GROUPS = gql`
  query GetWorkflowGroups(
    $limit: Int
    $offset: Int
    $searchText: String
    $orderBy: String
    $orderDirection: String
  ) {
    workflowGroups(
      limit: $limit
      offset: $offset
      searchText: $searchText
      orderBy: $orderBy
      orderDirection: $orderDirection
    ) {
      totalCount
      workflowGroups {
        id
        name
        workflow_count
        created_at
        updated_at
        creator {
          first_name
          last_name
        }
        updator {
          first_name
          last_name
        }
      }
    }
  }
`;

export const UPSERT_WORKFLOW_GROUP = gql`
  mutation UpsertWorkflowGroup($id: Int, $name: String!) {
    upsertWorkflowGroup(id: $id, name: $name) {
      success
      message
    }
  }
`;

export const DELETE_WORKFLOW_GROUP = gql`
  mutation DeleteWorkflowGroup($id: ID!) {
    deleteWorkflowGroup(id: $id) {
      success
      message
    }
  }
`;

// ─── Workflow Flows ────────────────────────────────────────────────
export const GET_WORKFLOW_FLOWS = gql`
  query GetWorkflowFlows(
    $limit: Int
    $offset: Int
    $searchText: String
    $groupId: Int
    $status: String
    $orderBy: String
    $orderDirection: String
  ) {
    workflowFlows(
      limit: $limit
      offset: $offset
      searchText: $searchText
      groupId: $groupId
      status: $status
      orderBy: $orderBy
      orderDirection: $orderDirection
    ) {
      totalCount
      workflowFlows {
        flow_id
        flow_name
        status
        group_id
        workflow_type_id
        created_at
        updated_at
        group {
          id
          name
        }
        workflow_type {
          id
          name
        }
        creator {
          first_name
          last_name
        }
        updator {
          first_name
          last_name
        }
        current_version {
          version_id
          version_name
          status
          is_current
        }
        is_mapped
      }
    }
  }
`;

export const GET_WORKFLOW_FLOW = gql`
  query GetWorkflowFlow($flowId: Int!) {
    workflowFlow(flowId: $flowId) {
      flow_id
      flow_name
      status
      workflow_type_id
      group {
        id
        name
      }
      workflow_type {
        id
        name
      }
      current_version {
        version_id
        version_name
        status
        is_current
        json_data
        ivr_json
      }
    }
  }
`;

export const UPSERT_WORKFLOW_FLOW = gql`
  mutation UpsertWorkflowFlow(
    $flowId: Int
    $flowName: String!
    $groupId: Int
    $workflowTypeId: Int
    $status: String
  ) {
    upsertWorkflowFlow(
      flowId: $flowId
      flowName: $flowName
      groupId: $groupId
      workflowTypeId: $workflowTypeId
      status: $status
    ) {
      success
      message
      id
    }
  }
`;

export const DELETE_WORKFLOW_FLOW = gql`
  mutation DeleteWorkflowFlow($flowId: ID!) {
    deleteWorkflowFlow(flowId: $flowId) {
      success
      message
    }
  }
`;

// ─── Workflow Versions ─────────────────────────────────────────────
export const GET_WORKFLOW_VERSIONS = gql`
  query GetWorkflowVersions($flowId: Int!) {
    workflowVersions(flowId: $flowId) {
      totalCount
      versions {
        version_id
        version_name
        status
        is_current
        created_at
        updated_at
      }
    }
  }
`;

export const CREATE_WORKFLOW_VERSION = gql`
  mutation CreateWorkflowVersion(
    $flowId: Int!
    $versionName: String!
    $jsonData: JSON
    $ivrJson: JSON
  ) {
    createWorkflowVersion(
      flowId: $flowId
      versionName: $versionName
      jsonData: $jsonData
      ivrJson: $ivrJson
    ) {
      success
      message
      id
    }
  }
`;

export const PUBLISH_WORKFLOW_VERSION = gql`
  mutation PublishWorkflowVersion($versionId: Int!) {
    publishWorkflowVersion(versionId: $versionId) {
      success
      message
    }
  }
`;

export const ARCHIVE_WORKFLOW_VERSION = gql`
  mutation ArchiveWorkflowVersion($versionId: Int!) {
    archiveWorkflowVersion(versionId: $versionId) {
      success
      message
    }
  }
`;

// ─── Canvas ────────────────────────────────────────────────────────
export const GET_WORKFLOW_CANVAS = gql`
  query GetWorkflowCanvas($flowId: Int!, $versionId: Int!) {
    workflowCanvas(flowId: $flowId, versionId: $versionId) {
      pages {
        id
        page_uuid
        page_name
        page_meta
      }
      nodes {
        id
        node_uuid
        node_name
        node_json
        page_id
      }
      edges {
        id
        edge_uuid
        edge_label
        edge_json
        page_id
      }
      globals {
        id
        globals_json
      }
    }
  }
`;

export const SAVE_WORKFLOW_CANVAS = gql`
  mutation SaveWorkflowCanvas(
    $flowId: Int!
    $versionId: Int!
    $pages: JSON!
    $nodes: JSON!
    $edges: JSON!
    $globalsJson: JSON
  ) {
    saveWorkflowCanvas(
      flowId: $flowId
      versionId: $versionId
      pages: $pages
      nodes: $nodes
      edges: $edges
      globalsJson: $globalsJson
    ) {
      success
      message
    }
  }
`;

// ─── Designer Canvas Draft Operations ────────────────────────────────────────
// These are fine-grained real-time save operations used inside the canvas editor

export const GET_FULL_WORKFLOW = gql`
  query GetFullWorkflow($flowId: Int!, $versionId: Int!) {
    workflowCanvas(flowId: $flowId, versionId: $versionId) {
      pages {
        id
        page_uuid
        page_name
        page_meta
      }
      nodes {
        id
        node_uuid
        node_name
        node_json
        page_id
      }
      edges {
        id
        edge_uuid
        edge_label
        edge_json
        page_id
      }
      globals {
        id
        globals_json
      }
    }
  }
`;

export const GET_WORKFLOW_PAGE = gql`
  query GetWorkflowPage($flow_id: ID!, $version_id: ID!, $page_uuid: String!) {
    getWorkflowPage(
      flow_id: $flow_id
      version_id: $version_id
      page_uuid: $page_uuid
    ) {
      edges
      nodes
      page
    }
  }
`;

export const SAVE_NODE_DRAFT = gql`
  mutation SaveNodeDraft(
    $flowId: Int!
    $versionId: Int!
    $pageId: Int!
    $nodeUuid: String!
    $nodeName: String
    $nodeJson: JSON
  ) {
    saveNodeDraft(
      flowId: $flowId
      versionId: $versionId
      pageId: $pageId
      nodeUuid: $nodeUuid
      nodeName: $nodeName
      nodeJson: $nodeJson
    ) {
      success
      message
      id
    }
  }
`;

export const DELETE_NODE_DRAFT = gql`
  mutation DeleteNodeDraft(
    $flowId: Int!
    $versionId: Int!
    $nodeUuid: String!
  ) {
    deleteNodeDraft(
      flowId: $flowId
      versionId: $versionId
      nodeUuid: $nodeUuid
    ) {
      success
      message
    }
  }
`;

export const SAVE_EDGE_DRAFTED = gql`
  mutation SaveEdgeDraft(
    $flowId: Int!
    $versionId: Int!
    $pageId: Int!
    $edgeUuid: String!
    $edgeLabel: String
    $edgeJson: JSON
  ) {
    saveEdgeDraft(
      flowId: $flowId
      versionId: $versionId
      pageId: $pageId
      edgeUuid: $edgeUuid
      edgeLabel: $edgeLabel
      edgeJson: $edgeJson
    ) {
      success
      message
      id
    }
  }
`;

export const DELETE_EDGE_DRAFT = gql`
  mutation DeleteEdgeDraft(
    $flowId: Int!
    $versionId: Int!
    $edgeUuid: String!
  ) {
    deleteEdgeDraft(
      flowId: $flowId
      versionId: $versionId
      edgeUuid: $edgeUuid
    ) {
      success
      message
    }
  }
`;

export const CREATE_DRAFT_PAGE = gql`
  mutation CreateDraftPage(
    $flowId: Int!
    $versionId: Int!
    $pageName: String!
    $pageMeta: JSON
  ) {
    createDraftPage(
      flowId: $flowId
      versionId: $versionId
      pageName: $pageName
      pageMeta: $pageMeta
    ) {
      success
      message
      id
    }
  }
`;

export const DELETE_DRAFT_PAGE = gql`
  mutation DeleteDraftPage($flowId: Int!, $versionId: Int!, $pageId: Int!) {
    deleteDraftPage(flowId: $flowId, versionId: $versionId, pageId: $pageId) {
      success
      message
    }
  }
`;

export const SAVE_PAGE_DRAFT = gql`
  mutation SavePageDraft(
    $flowId: Int!
    $versionId: Int!
    $pageId: Int!
    $pageName: String
    $pageMeta: JSON
  ) {
    savePageDraft(
      flowId: $flowId
      versionId: $versionId
      pageId: $pageId
      pageName: $pageName
      pageMeta: $pageMeta
    ) {
      success
      message
    }
  }
`;

export const SAVE_GLOBALS_DRAFT = gql`
  mutation SaveGlobalsDraft(
    $flowId: Int!
    $versionId: Int!
    $globalsJson: JSON
  ) {
    saveGlobalsDraft(
      flowId: $flowId
      versionId: $versionId
      globalsJson: $globalsJson
    ) {
      success
      message
    }
  }
`;

export const SAVE_VERSION_META_DRAFT = gql`
  mutation SaveVersionMetaDraft($versionId: Int!, $metaJson: JSON) {
    saveVersionMetaDraft(versionId: $versionId, metaJson: $metaJson) {
      success
      message
    }
  }
`;

export const SAVE_WORKFLOW = gql`
  mutation SaveWorkflow(
    $flow_id: ID!
    $version_id: ID!
    $status: String
    $is_current: Boolean
    $ivr_json: JSON
  ) {
    saveWorkflow(
      flow_id: $flow_id
      version_id: $version_id
      status: $status
      is_current: $is_current
      ivr_json: $ivr_json
    ) {
      message
      success
    }
  }
`;

export const SYNC_WORKFLOW_DRAFT = gql`
  mutation SyncWorkflowDraft(
    $flow_id: ID!
    $version_id: ID!
    $json_data: JSON!
  ) {
    syncWorkflowDraft(
      flow_id: $flow_id
      version_id: $version_id
      json_data: $json_data
    ) {
      success
      message
      version_meta
    }
  }
`;

export const COPY_WORKFLOW = gql`
  mutation CopyWorkflow(
    $source_flow_id: Int!
    $source_version_id: Int!
    $new_flow_name: String!
    $group_id: Int
  ) {
    copyWorkflow(
      source_flow_id: $source_flow_id
      source_version_id: $source_version_id
      new_flow_name: $new_flow_name
      group_id: $group_id
    ) {
      success
      message
      id
    }
  }
`;

export const DUPLICATE_WORKFLOW = gql`
  mutation DuplicateWorkflowVersion(
    $flow_id: Int!
    $source_version_id: Int!
    $new_version_name: String!
  ) {
    duplicateWorkflowVersion(
      flow_id: $flow_id
      source_version_id: $source_version_id
      new_version_name: $new_version_name
    ) {
      success
      message
      id
    }
  }
`;

export const IMPORT_WORKFLOW_DRAFT = gql`
  mutation ImportWorkflowDraft(
    $flowId: Int!
    $versionId: Int!
    $importData: JSON!
  ) {
    importWorkflowDraft(
      flowId: $flowId
      versionId: $versionId
      importData: $importData
    ) {
      success
      message
      pages
      version_meta
    }
  }
`;

export const LIST_EXECUTIONS = gql`
  query ListExecutions($flowId: Int!, $limit: Int, $offset: Int) {
    listExecutions(flowId: $flowId, limit: $limit, offset: $offset) {
      id
      session_id
      visitor_id
      conversation_id
      status
      waiting_for_input
      current_page
      flow_version
      created_at
      updated_at
      path
    }
  }
`;

export const GET_EXECUTION = gql`
  query GetExecution($id: Int!) {
    getExecution(id: $id) {
      id
      flow_id
      session_id
      visitor_id
      conversation_id
      status
      waiting_for_input
      current_page
      current_node
      flow_version
      created_at
      updated_at
      path
    }
  }
`;

// ─── API Node ────────────────────────────────────────────────────────────────
export const TEST_API_NODE = gql`
  mutation TestApiNode($input: ApiTestInput!) {
    testApiNode(input: $input) {
      status
      statusText
      data
      headers
    }
  }
`;

export const CREATE_EXECUTION = gql`
  mutation CreateExecution(
    $flow_id: Int!
    $session_id: String!
    $visitor_id: String
    $conversation_id: String
    $status: String
  ) {
    createExecution(
      flow_id: $flow_id
      session_id: $session_id
      visitor_id: $visitor_id
      conversation_id: $conversation_id
      status: $status
    ) {
      id
      status
    }
  }
`;

export const UPDATE_EXECUTION = gql`
  mutation UpdateExecution(
    $id: Int!
    $session_id: String
    $visitor_id: String
    $conversation_id: String
    $path: JSON
    $current_node: JSON
    $waiting_for_input: Boolean
    $current_page: String
    $status: String
  ) {
    updateExecution(
      id: $id
      session_id: $session_id
      visitor_id: $visitor_id
      conversation_id: $conversation_id
      path: $path
      current_node: $current_node
      waiting_for_input: $waiting_for_input
      current_page: $current_page
      status: $status
    ) {
      id
      status
    }
  }
`;
