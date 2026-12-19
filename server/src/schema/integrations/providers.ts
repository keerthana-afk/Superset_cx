import { gql } from "graphql-tag";

const IdentityProvider = gql`
  directive @auth(requires: [String]!) on FIELD_DEFINITION
  scalar JSON

  type Modifier {
    first_name: String
    last_name: String
    profile_img: String
  }

  type IdentityProviderRole {
    id: Int
    name: String
  }

  type IdentityProvider {
    id: Int
    name: String
    display_name: String
    config: JSON
    is_enabled: Boolean
    role_id: Int
    role: IdentityProviderRole
    created_at: Date
    updated_at: Date
    created_by: Int
    updated_by: Int
    creator: Modifier
    updator: Modifier
  }



  type IdentityProviderApiResponse {
    success: Boolean!
    message: String
  }

  type TestAppServerResponse {
    success: Boolean!
    message: String
  }

  type Query {
    applicationServerProvider: IdentityProvider @auth(requires: ["viewAuthProvider"])
    applicationServerProviders: [IdentityProvider] @auth(requires: ["viewAuthProvider"])
    connectors: [IdentityProvider] @auth(requires: ["viewAuthProvider"])
  }

  type Mutation {
    upsertApplicationServerProvider(
      id: Int
      display_name: String
      config: JSON!
      name: String
    ): IdentityProviderApiResponse @auth(requires: ["createAuthProvider", "updateAuthProvider"])

    deleteApplicationServerProvider(
      id: Int!
    ): IdentityProviderApiResponse @auth(requires: ["updateAuthProvider"])

    deleteConnector(
      id: Int!
    ): IdentityProviderApiResponse @auth(requires: ["updateAuthProvider"])

    testApplicationServerConnection(
      config: JSON!
    ): TestAppServerResponse
  }
`;

export default IdentityProvider;
