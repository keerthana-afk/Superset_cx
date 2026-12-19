import { gql } from "@apollo/client";

export const GET_NODE_DICTIONARIES = gql`
  query GetNodeDictionaries(
    $limit: Int
    $offset: Int
    $searchText: String
    $type: [String]
    $channel: String
    $orderBy: String
    $orderDirection: String
  ) {
    nodeDictionaries(
      limit: $limit
      offset: $offset
      searchText: $searchText
      type: $type
      channel: $channel
      orderBy: $orderBy
      orderDirection: $orderDirection
    ) {
      totalCount
      nodeDictionaries {
        id
        name
        type
        content
        channel
        created_at
        updated_at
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

export const UPSERT_NODE_DICTIONARY = gql`
  mutation UpsertNodeDictionary(
    $id: Int
    $name: String!
    $type: String!
    $content: JSON!
    $channel: String
  ) {
    upsertNodeDictionary(
      id: $id
      name: $name
      type: $type
      content: $content
      channel: $channel
    ) {
      success
      message
      id
    }
  }
`;

export const DELETE_NODE_DICTIONARY = gql`
  mutation DeleteNodeDictionary($id: ID!) {
    deleteNodeDictionary(id: $id) {
      success
      message
    }
  }
`;
