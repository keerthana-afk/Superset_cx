import { gql } from "graphql-tag";

const AudioGroups = gql`
  directive @auth(requires: [String]!) on FIELD_DEFINITION
  scalar Date
  scalar Upload

  type Modifier {
    first_name: String
    last_name: String
  }

  type AudioGroup {
    id: ID!
    name: String!
    audio_files_count: Int
    created_at: Date
    updated_at: Date
    created_by: Int
    updated_by: Int
    creator: Modifier
    updator: Modifier
  }

  type AudioGroupResult {
    totalCount: Int
    audioGroups: [AudioGroup]
  }

  type AudioGroupApiResponse {
    success: Boolean!
    message: String
  }

  type Query {
    audioGroups(
      limit: Int
      offset: Int
      searchText: String
      orderBy: String
      orderDirection: String
    ): AudioGroupResult @auth(requires: ["viewAudioGroup"])
  }

  type Mutation {
    upsertAudioGroup(id: Int, name: String!): AudioGroupApiResponse
      @auth(requires: ["createAudioGroup", "updateAudioGroup"])

    deleteAudioGroup(id: ID!): AudioGroupApiResponse
      @auth(requires: ["deleteAudioGroup"])
  }
`;

export default AudioGroups;
