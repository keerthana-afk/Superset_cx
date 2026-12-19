import { gql } from "@apollo/client";

export const GET_LOCATIONS = gql`
  query (
    $limit: Int
    $offset: Int
    $search: String
    $orderBy: String
    $orderDirection: String
  ) {
    locations(
      limit: $limit
      offset: $offset
      search: $search
      orderBy: $orderBy
      orderDirection: $orderDirection
    ) {
      totalCount
      locations {
        id
        location_name
        prompt_id
        created_at
        audioMappings {
          id
          location_id
          language_id
          group_id
          audio_file_id
        }
      }
    }
  }
`;

export const UPSERT_LOCATION = gql`
  mutation (
    $type: String!
    $id: ID
    $location_name: String!
    $prompt_id: String!
    $audioMappings: [LocationAudioMappingInput]!
    $isDelete: Boolean
    $deletedAudioIds: [ID]
  ) {
    upsertLocation(
      type: $type
      id: $id
      location_name: $location_name
      prompt_id: $prompt_id
      audioMappings: $audioMappings
      isDelete: $isDelete
      deletedAudioIds: $deletedAudioIds
    )
  }
`;

export const LocationAudioMappingInput = gql`
  input LocationAudioMappingInput {
    id: Int
    language_id: Int!
    audio_file_id: Int!
  }
`;

export const DELETE_LOCATION = gql`
  mutation deleteLocation($id: ID!) {
    deleteLocation(id: $id)
  }
`;

export const GET_LOCATION_OPTIONS = gql`
  query {
    getAudioGroups {
      label
      value
    }
    getDefaultLanguage {
      label
      value
    }
  }
`;
