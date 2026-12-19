import { gql } from "graphql-tag";

const AuthProvider = gql`
  directive @auth(requires: [String]!) on FIELD_DEFINITION
  scalar JSON

  type Modifier {
    first_name: String
    last_name: String
    profile_img: String
  }

  type AuthProviderApiResponse {
    success: Boolean!
    message: String
  }

  type AuthProviderRole {
    id: Int
    name: String
  }

  type AuthProvider {
    id: Int
    name: String
    display_name: String
    config: JSON
    is_enabled: Boolean
    role_id: Int
    role: AuthProviderRole
    created_at: Date
    updated_at: Date
    created_by: Int
    updated_by: Int
    creator: Modifier
    updator: Modifier
  }

  type AuthProviderOption {
    id: Int
    name: String
    display_name: String
  }

  type AuthProvidersResult {
    totalCount: Int
    authProviders(limit: Int, offset: Int): [AuthProvider]
  }

  type Query {
    authProvider: AuthProvider @auth(requires: ["viewAuthProvider"])
  }

  type TestLdapResponse {
    success: Boolean!
    message: String
    traceId: String
    steps: JSON
    user: JSON
  }

  type Mutation {
    upsertAuthProvider(
      id: Int
      role_id: Int
      name: String!
      display_name: String!
      config: JSON!
      is_enabled: Boolean
    ): AuthProviderApiResponse
      @auth(requires: ["createAuthProvider", "updateAuthProvider"])

    testLdapConnection(
      url: String
      bindDN: String
      bindCredentials: String
      searchBase: String
      searchFilter: String
      secureConnectionEnabled: Boolean
      testUsername: String
      testPassword: String
    ): TestLdapResponse
  }
`;

export default AuthProvider;
