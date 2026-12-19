import { gql } from "graphql-tag";

const AudioFilesSchema = gql`
  directive @auth(requires: [String]!) on FIELD_DEFINITION
  scalar Date
  scalar Upload

  type AudioFile {
    id: Int!
    file_name: String
    file_path: String
    file_size: Int
    language_id: Int
    audio_group_id: ID
    mime_type: String
    activeLocations: [String]
    activePromotions: [String]
    created_at: Date
    created_by: Int
    updated_by: Int
    updated_at: Date
    language: Language
  }

  type AudioFilesResult {
    totalCount: Int
    audioFiles: [AudioFile]
  }

  type FetechIVRAudioFilesResult {
    promoName: String
    audioPath: String
  }

  type Query {
    audioFiles(
      limit: Int
      offset: Int
      search: String
      language_id: String
      group_id: String
      orderBy: String
      orderDirection: String
      includeMappings: Boolean
    ): AudioFilesResult

    fetchIVRAudioFiles(
      promoName: String
      language: String
    ): FetechIVRAudioFilesResult
  }

  type Mutation {
    uploadAudioFile(files: [Upload!]!, language_id: ID, group_id: ID): Boolean
    deleteAudioFile(id: ID!): Boolean
    deleteAudioFiles(ids: [ID!]!): Boolean
  }
`;

export default AudioFilesSchema;
