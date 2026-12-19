import { gql } from "@apollo/client";

export const GET_ALL_AUDIO_GROUP = gql`
  query (
    $limit: Int
    $offset: Int
    $searchText: String
    $orderBy: String
    $orderDirection: String
  ) {
    audioGroups(
      limit: $limit
      offset: $offset
      searchText: $searchText
      orderBy: $orderBy
      orderDirection: $orderDirection
    ) {
      totalCount
      audioGroups {
        id
        name
        audio_files_count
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

export const UPSERT_AUDIO_GROUP = gql`
  mutation ($id: Int, $name: String!) {
    upsertAudioGroup(id: $id, name: $name) {
      success
      message
    }
  }
`;

export const DELETE_AUDIO_GROUP = gql`
  mutation ($id: ID!) {
    deleteAudioGroup(id: $id) {
      success
      message
    }
  }
`;

export const GET_AUDIO_GROUPS_OPTIONS = gql`
  query {
    audioGroups(limit: 1000, orderBy: "name", orderDirection: "ASC") {
      audioGroups {
        id
        name
      }
    }
  }
`;
