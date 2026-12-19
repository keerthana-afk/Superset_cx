import { gql } from "graphql-tag";

const Authentication = gql`
  type AuthenticatedUser {
    id: ID
    first_name: String
    last_name: String
    email: String
    password: String
    long_id: String
    role_id: ID
    active: Boolean
    permissions: [String]
  }

  type AuthPayload {
    token: String!
    user: AuthenticatedUser
  }

  type TokenResponse {
    validity: Boolean!
    permissions: String
    id: ID
    name: String
    email: String
    profile_img: String
  }

  type AuthTypeResponse {
    exists: Boolean!
    authType: String!
    email: String
  }

  type Query {
    verifyToken: TokenResponse!
    checkUserAuthType(email: String!): AuthTypeResponse!
  }

  type Mutation {
    login(email: String!, password: String!): AuthPayload
    ldapLogin(email: String!, password: String!): AuthPayload
    logout: Boolean
    signup(
      first_name: String!
      last_name: String
      email: String!
      password: String!
    ): AuthPayload
    generateApiToken(expiresIn: String, email: String): String!
  }
`;

export default Authentication;
