import { gql } from "@apollo/client";

export const GET_UPLOADS = gql`
  query (
    $offset: Int!
    $limit: Int!
    $search: String
    $language_id: String
    $group_id: String
    $orderBy: String
    $orderDirection: String
    $includeMappings: Boolean
  ) {
    audioFiles(
      offset: $offset
      limit: $limit
      search: $search
      language_id: $language_id
      group_id: $group_id
      orderBy: $orderBy
      orderDirection: $orderDirection
      includeMappings: $includeMappings
    ) {
      audioFiles {
        id
        file_name
        file_path
        file_size
        activePromotions
        activeLocations
        created_at
        language {
          id
          name
        }
      }
      totalCount
    }
  }
`;

export const UPSERT_UPLOAD = gql`
  mutation ($files: [Upload!]!, $language_id: ID!, $group_id: ID) {
    uploadAudioFile(
      files: $files
      language_id: $language_id
      group_id: $group_id
    )
  }
`;

export const DELETE_UPLOAD = gql`
  mutation ($id: ID!) {
    deleteAudioFile(id: $id)
  }
`;

export const DELETE_MULTIPLE_UPLOADS = gql`
  mutation ($ids: [ID!]!) {
    deleteAudioFiles(ids: $ids)
  }
`;

export const GET_LANGUAGES = gql`
  query GetLanguages(
    $limit: Int
    $offset: Int
    $search: String
    $existingIds: [Int]
  ) {
    languages(
      limit: $limit
      offset: $offset
      search: $search
      existingIds: $existingIds
    ) {
      languages {
        id
        name
        language_code
      }
      totalCount
    }
  }
`;

export const GET_UPLOAD_OPTIONS = gql`
  query GetUploadOptions {
    getLanguages: languages(limit: 1000) {
      languages {
        value: id
        label: name
      }
    }
    getAudioGroups: audioGroups(limit: 1000) {
      audioGroups {
        value: id
        label: name
      }
    }
  }
`;

// ─── Designer-specific audio queries ──────────────────────────────────────────
// Used by the CX Designer canvas prompts and node configs
export const GET_ALL_AUDIO_FILES = gql`
  query GetAllAudioFiles(
    $offset: Int
    $search: String
    $language_id: String
    $group_id: String
  ) {
    audioFiles(
      limit: 2000
      offset: $offset
      search: $search
      language_id: $language_id
      group_id: $group_id
    ) {
      audioFiles {
        id
        file_name
        file_path
        language_id
        language {
          id
          name
        }
      }
      totalCount
    }
  }
`;
