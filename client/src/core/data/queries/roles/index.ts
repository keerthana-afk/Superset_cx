import { gql } from "@apollo/client";

export const GET_ROLES = gql`
  query (
    $limit: Int
    $offset: Int
    $searchText: String
    $dateRange: [String]
    $orderBy: String
    $orderDirection: String
  ) {
    roles(
      limit: $limit
      offset: $offset
      searchText: $searchText
      dateRange: $dateRange
      orderBy: $orderBy
      orderDirection: $orderDirection
    ) {
      totalCount
      roles {
        id
        name
        permissions
        is_super_admin
        created_at
        created_by
        updated_at
        updated_by
        users_count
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

export const UPSERT_ROLE = gql`
  mutation ($id: Int, $name: String!, $permissions: [String]) {
    upsertRole(id: $id, name: $name, permissions: $permissions) {
      success
      message
    }
  }
`;

export const DELETE_ROLE = gql`
  mutation ($id: Int!) {
    deleteRole(id: $id) {
      success
      message
    }
  }
`;
