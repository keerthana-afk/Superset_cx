import { gql } from "@apollo/client";

export const GET_GENERAL_SETTINGS = gql`
  query ($type: String) {
    generalSettings(type: $type) {
      id
      type
      field
      value
    }
  }
`;

export const UPDATE_GENERAL_SETTINGS = gql`
  mutation ($id: ID, $type: String, $field: String, $value: String!) {
    updateGeneralSettings(id: $id, type: $type, field: $field, value: $value) {
      id
      value
    }
  }
`;

export const TEST_BI_CONNECTION = gql`
  mutation (
    $source: String!
    $url: String
    $username: String
    $password: String
  ) {
    testBiConnection(
      source: $source
      url: $url
      username: $username
      password: $password
    ) {
      success
      message
    }
  }
`;

export const UPSERT_GENERAL_SETTING = gql`
  mutation ($id: ID, $type: String!, $field: String, $value: String!) {
    upsertGeneralSetting(id: $id, type: $type, field: $field, value: $value) {
      id
      type
      field
      value
    }
  }
`;

export const UPLOAD_WORKSPACE_LOGO = gql`
  mutation ($file_name: String!, $base64: String!, $content_type: String) {
    uploadWorkspaceLogo(
      file_name: $file_name
      base64: $base64
      content_type: $content_type
    ) {
      success
      message
      path
    }
  }
`;

export const DELETE_WORKSPACE_LOGO = gql`
  mutation ($file_url: String!) {
    deleteWorkspaceLogo(file_url: $file_url) {
      success
      message
    }
  }
`;
