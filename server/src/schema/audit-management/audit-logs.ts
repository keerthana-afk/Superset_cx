import { gql } from "graphql-tag";

const Branch = gql`
  directive @auth(requires: [String]!) on FIELD_DEFINITION
  scalar Date

  type Modifier {
    first_name: String
    last_name: String
  }

  type AuditLog {
    id: ID
    action: String!
    description: String!
    type: String!
    created_at: Date
    updated_at: Date
    created_by: Int
    updated_by: Int
    creator: Modifier
    updator: Modifier
  }

  type AuditLogsResult {
    totalCount: Int
    auditLogs: [AuditLog]
  }

  type Query {
    auditLogs(
      limit: Int
      offset: Int
      searchText: String
      dateRange: [String]
      action: String
      loggedBy: Int
      orderBy: String
      orderDirection: String
      type: String
      excludeType: String
    ): AuditLogsResult @auth(requires: ["viewAuditLogs"])
  }
`;

export default Branch;
