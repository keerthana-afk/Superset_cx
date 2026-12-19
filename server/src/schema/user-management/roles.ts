import { gql } from "graphql-tag";

const Role = gql`
  directive @auth(requires: [String]!) on FIELD_DEFINITION
  scalar Date

  type Modifier {
    first_name: String
    last_name: String
  }

  type RoleApiResponse {
    success: Boolean!
    message: String
  }

  type Role {
    id: ID
    name: String
    permissions: [String]
    is_super_admin: Boolean
    created_at: Date
    updated_at: Date
    created_by: Int
    updated_by: Int
    creator: Modifier
    updator: Modifier
    users_count: Int
  }

  type RolesResult {
    totalCount: Int
    roles(limit: Int, offset: Int): [Role]
  }

  type Query {
    roles(
      limit: Int
      offset: Int
      searchText: String
      dateRange: [String]
      orderBy: String
      orderDirection: String
    ): RolesResult @auth(requires: ["viewRole"])
  }

  type Mutation {
    upsertRole(id: Int, name: String!, permissions: [String]): RoleApiResponse
      @auth(requires: ["createRole", "updateRole"])
    deleteRole(id: Int!): RoleApiResponse! @auth(requires: ["deleteRole"])
  }
`;

export default Role;
