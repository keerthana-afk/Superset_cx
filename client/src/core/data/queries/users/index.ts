import { gql } from "@apollo/client";

export const GET_USERS = gql`
  query (
    $offset: Int!
    $limit: Int!
    $search: String
    $status: String
    $orderBy: String
    $orderDirection: String
  ) {
    users(
      offset: $offset
      limit: $limit
      search: $search
      status: $status
      orderBy: $orderBy
      orderDirection: $orderDirection
    ) {
      users {
        id
        first_name
        last_name
        username
        email
        profile_img
        gender
        role_id
        social_source
        role {
          name
        }
        deleted_at
      }
      totalCount
    }
  }
`;

export const GET_USER_BY_ID = gql`
  query ($id: ID!) {
    user(id: $id) {
      id
      first_name
      last_name
      username
      email
      profile_img
      gender
      role_id
      social_source
      deleted_at
      role {
        name
      }
    }
  }
`;

export const USER_OPTIONS = gql`
  query {
    getRoles {
      label
      value
    }
    getUsers {
      label
      value
    }
  }
`;

export const UPSERT_USER = gql`
  mutation ($input: UpsertUserInput!) {
    upsertUser(input: $input)
  }
`;

export const DISABLE_USER = gql`
  mutation ($id: ID!, $is_active: Boolean!) {
    disableUser(id: $id, is_active: $is_active) {
      success
      message
    }
  }
`;

export const DELETE_USER = gql`
  mutation ($id: ID!) {
    deleteUser(id: $id) {
      success
      message
    }
  }
`;
