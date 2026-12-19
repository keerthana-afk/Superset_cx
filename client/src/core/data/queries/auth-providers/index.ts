import { gql } from "@apollo/client";

export const GET_AUTH_PROVIDER = gql`
  query {
    authProvider {
      id
      name
      display_name
      config
      is_enabled
      role_id
      created_at
      created_by
      updated_at
      updated_by
      role {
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
    }
  }
`;

export const UPSERT_AUTH_PROVIDER = gql`
  mutation (
    $id: Int
    $name: String!
    $display_name: String!
    $config: JSON!
    $is_enabled: Boolean
    $role_id: Int
  ) {
    upsertAuthProvider(
      id: $id
      name: $name
      display_name: $display_name
      config: $config
      is_enabled: $is_enabled
      role_id: $role_id
    ) {
      success
      message
    }
  }
`;

export const AUTH_PROVIDER_OPTIONS = gql`
  query {
    getRoles {
      label
      value
    }
  }
`;

export const TEST_LDAP_CONNECTION = gql`
  mutation (
    $url: String
    $bindDN: String
    $bindCredentials: String
    $searchBase: String
    $searchFilter: String
    $secureConnectionEnabled: Boolean
    $testUsername: String
    $testPassword: String
  ) {
    testLdapConnection(
      url: $url
      bindDN: $bindDN
      bindCredentials: $bindCredentials
      searchBase: $searchBase
      searchFilter: $searchFilter
      secureConnectionEnabled: $secureConnectionEnabled
      testUsername: $testUsername
      testPassword: $testPassword
    ) {
      success
      message
      traceId
      steps
    }
  }
`;
