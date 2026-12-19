import { gql } from "@apollo/client";

// ── End-user report viewer ──────────────────────────────────────────
export const GET_MY_DASHBOARDS = gql`
  query ($dashboardType: String) {
    myDashboards(dashboardType: $dashboardType) {
      id
      name
      description
      source
      dashboard_type
      filters
    }
  }
`;

export const GET_DASHBOARD_EMBED = gql`
  query ($dashboardId: Int!) {
    dashboardEmbed(dashboardId: $dashboardId) {
      source
      supersetDomain
      dashboardUuid
      guestToken
      embedUrl
    }
  }
`;

// ── Admin: manage dashboards catalog ────────────────────────────────
export const AVAILABLE_EXTERNAL_DASHBOARDS = gql`
  query {
    availableExternalDashboards {
      id
      name
      source
      dashboard_type
      external_id
      slug
      is_active
      allowed_domains
      embedded_uuid
      embedding_enabled
      embedding_ready
    }
  }
`;

// Sync Catalog button — pulls every dashboard from Superset/Grafana and
// returns catalog rows that no longer exist there (orphans).
export const SYNC_EXTERNAL_DASHBOARDS = gql`
  query {
    syncExternalDashboards {
      message
      syncedSources
      dashboards {
        id
        name
      }
      orphans {
        id
        name
        source
        dashboard_type
        external_id
        slug
      }
    }
  }
`;

// Reset Catalog — when the Superset/Grafana instance changed. Deletes every
// dashboard, folder entry and individual role assignment; keeps folders.
export const RESET_DASHBOARD_CATALOG = gql`
  mutation ($confirmText: String!, $source: String, $resyncAfterReset: Boolean) {
    resetDashboardCatalog(
      confirmText: $confirmText
      source: $source
      resyncAfterReset: $resyncAfterReset
    ) {
      success
      message
      removedDashboards
      removedRoleAssignments
      removedFolderEntries
      keptFolders
      sync {
        message
        syncedSources
      }
    }
  }
`;

export const REMOVE_ORPHAN_DASHBOARDS = gql`
  mutation ($ids: [Int!]!) {
    removeOrphanDashboards(ids: $ids) {
      success
      message
    }
  }
`;

export const GET_ALL_DASHBOARDS = gql`
  query (
    $limit: Int
    $offset: Int
    $searchText: String
    $source: String
    $orderBy: String
    $orderDirection: String
  ) {
    dashboards(
      limit: $limit
      offset: $offset
      searchText: $searchText
      source: $source
      orderBy: $orderBy
      orderDirection: $orderDirection
    ) {
      totalCount
      dashboards {
        id
        name
        description
        source
        dashboard_type
        external_id
        slug
        is_active
        allowed_domains
        embedded_uuid
        embedding_enabled
        embedding_ready
        assigned_roles_count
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

export const UPSERT_DASHBOARD = gql`
  mutation (
    $id: Int
    $name: String!
    $description: String
    $source: String!
    $dashboard_type: String!
    $external_id: String!
    $slug: String
    $is_active: Boolean
  ) {
    upsertDashboard(
      id: $id
      name: $name
      description: $description
      source: $source
      dashboard_type: $dashboard_type
      external_id: $external_id
      slug: $slug
      is_active: $is_active
    ) {
      success
      message
    }
  }
`;

export const DELETE_DASHBOARD = gql`
  mutation ($id: Int!) {
    deleteDashboard(id: $id) {
      success
      message
    }
  }
`;

// ── Admin: role-wise dashboard assignment ───────────────────────────
export const GET_ROLE_DASHBOARDS = gql`
  query ($roleId: Int!) {
    roleDashboards(roleId: $roleId) {
      id
      role_id
      dashboard_id
      filters
      dashboard {
        id
        name
        source
        dashboard_type
        external_id
        slug
      }
    }
    roleFolders(roleId: $roleId)
  }
`;

export const ASSIGN_DASHBOARDS_TO_ROLE = gql`
  mutation ($roleId: Int!, $dashboards: [RoleDashboardInput!]!, $assignedFolders: [Int]) {
    assignDashboardsToRole(roleId: $roleId, dashboards: $dashboards, assignedFolders: $assignedFolders) {
      success
      message
    }
  }
`;

export const UPDATE_DASHBOARD_EMBEDDED_CONFIG = gql`
  mutation ($dashboardId: String!, $allowedDomains: [String]!) {
    updateDashboardEmbeddedConfig(
      dashboardId: $dashboardId
      allowedDomains: $allowedDomains
    ) {
      success
      message
    }
  }
`;

export const BULK_UPDATE_DASHBOARD_EMBEDDED_CONFIG = gql`
  mutation ($dashboardIds: [String!]!, $allowedDomains: [String]!) {
    bulkUpdateDashboardEmbeddedConfig(
      dashboardIds: $dashboardIds
      allowedDomains: $allowedDomains
    ) {
      success
      message
      updatedCount
      failedDashboards
    }
  }
`;

export const GET_SUPERSET_DASHBOARD_FILTERS = gql`
  query ($dashboardId: String!) {
    supersetDashboardFilters(dashboardId: $dashboardId) {
      filters {
        name
        column
        type
        values
      }
    }
  }
`;

