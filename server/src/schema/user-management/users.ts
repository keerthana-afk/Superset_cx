import { gql } from "graphql-tag";

const User = gql`
  directive @auth(requires: [String]!) on FIELD_DEFINITION
  scalar Upload

  input UpsertUserInput {
    id: ID
    profile_img: String
    profile_img_file: Upload
    first_name: String!
    last_name: String
    username: String
    email: String!
    password: String
    gender: String
    role_id: Int
    social_source: String
  }

  type UserResult {
    users: [User!]
    totalCount: Int
  }

  type User {
    id: ID!
    first_name: String!
    last_name: String
    username: String
    email: String!
    profile_img: String
    gender: String
    role_id: Int
    social_source: String
    role: Role
    deleted_at: Date
  }

  type UserApiResponse {
    success: Boolean!
    message: String
  }

  type Query {
    user(id: ID!): User
    users(
      offset: Int
      limit: Int
      search: String
      status: String
      orderBy: String
      orderDirection: String
    ): UserResult @auth(requires: ["viewUser"])
  }

  type Mutation {
    upsertUser(input: UpsertUserInput!): Boolean
      @auth(requires: ["createUser", "updateUser"])

    disableUser(id: ID!, is_active: Boolean!): UserApiResponse
      @auth(requires: ["updateUser"])

    deleteUser(id: ID!): UserApiResponse
      @auth(requires: ["deleteUser"])
  }
`;

export default User;
