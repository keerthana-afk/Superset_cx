import { gql } from "@apollo/client";

export const GET_APP_SERVER_PROVIDER = gql`
  query GetAppServerProvider {
    applicationServerProvider {
      id
      name
      display_name
      config
      is_enabled
    }
  }
`;

export const GET_APP_SERVER_PROVIDERS = gql`
  query GetAppServerProviders {
    applicationServerProviders {
      id
      name
      display_name
      config
      is_enabled
    }
  }
`;

export const UPSERT_APP_SERVER_PROVIDER = gql`
  mutation UpsertApplicationServerProvider($id: Int, $display_name: String, $config: JSON!, $name: String) {
    upsertApplicationServerProvider(id: $id, display_name: $display_name, config: $config, name: $name) {
      success
      message
    }
  }
`;

export const DELETE_APP_SERVER_PROVIDER = gql`
  mutation DeleteApplicationServerProvider($id: Int!) {
    deleteApplicationServerProvider(id: $id) {
      success
      message
    }
  }
`;

export const TEST_APP_SERVER_CONNECTION = gql`
  mutation TestApplicationServerConnection($config: JSON!) {
    testApplicationServerConnection(config: $config) {
      success
      message
    }
  }
`;

export const GET_CONNECTORS = gql`
  query GetConnectors {
    connectors {
      id
      name
      display_name
      config
      is_enabled
    }
  }
`;

export const DELETE_CONNECTOR = gql`
  mutation DeleteConnector($id: Int!) {
    deleteConnector(id: $id) {
      success
      message
    }
  }
`;
