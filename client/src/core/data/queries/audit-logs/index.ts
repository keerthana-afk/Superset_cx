import { gql } from "@apollo/client";

export const GET_AUDIT_LOGS = gql`
  query (
    $limit: Int
    $offset: Int
    $searchText: String
    $dateRange: [String]
    $action: String
    $loggedBy: Int
    $orderBy: String
    $orderDirection: String
    $type: String
    $excludeType: String
  ) {
    auditLogs(
      limit: $limit
      offset: $offset
      searchText: $searchText
      dateRange: $dateRange
      action: $action
      loggedBy: $loggedBy
      orderBy: $orderBy
      orderDirection: $orderDirection
      type: $type
      excludeType: $excludeType
    ) {
      totalCount
      auditLogs {
        id
        action
        description
        type
        created_at
        created_by
        updated_at
        updated_by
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

export const AUDIT_ACTION_OPTIONS = gql`
  query($type: String, $excludeType: String) {
    getAuditActions(type: $type, excludeType: $excludeType) {
      label
      value
    }
  }
`;

export const AUDIT_LOGGED_BY_OPTIONS = gql`
  query {
    getUsers {
      label
      value
    }
  }
`;
