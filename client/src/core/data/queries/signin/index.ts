import { gql } from "@apollo/client";

export const LOGIN_MUTATION = gql`
  mutation ($email: String!, $password: String!) {
    login(email: $email, password: $password) {
      token
      user {
        id
        email
        first_name
      }
    }
  }
`;

export const LDAP_MUTATION = gql`
  mutation ($email: String!, $password: String!) {
    ldapLogin(email: $email, password: $password) {
      token
      user {
        id
        email
        first_name
      }
    }
  }
`;

export const LOGOUT_MUTATION = gql`
  mutation {
    logout
  }
`;

export const CHECK_USER_AUTH_TYPE = gql`
  query CheckUserAuthType($email: String!) {
    checkUserAuthType(email: $email) {
      exists
      authType
      email
    }
  }
`;

export const SIGNUP_MUTATION = gql`
  mutation (
    $first_name: String!
    $last_name: String
    $email: String!
    $password: String!
  ) {
    signup(
      first_name: $first_name
      last_name: $last_name
      email: $email
      password: $password
    ) {
      token
      user {
        id
        email
        first_name
      }
    }
  }
`;

export const GET_CURRENT_USER = gql`
  query {
    currentUser {
      id
      email
      first_name
    }
  }
`;

export const VERIFY_TOKEN = gql`
  query {
    verifyToken {
      validity
      permissions
      id
      name
      email
      profile_img
    }
  }
`;
