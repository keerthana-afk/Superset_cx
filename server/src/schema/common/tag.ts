import { gql } from "graphql-tag";

const TagSchema = gql`
  input TagInput {
    id: Int
    workspace_id: Int!
    name: String!
    color: String
  }

  input EntityTagInput {
    tag_ids: [Int!]!
    entity_type: String!
    entity_id: Int!
  }

  type Tag {
    id: Int
    workspace_id: Int
    name: String
    color: String
    created_at: String
    created_by: Int
    updated_at: String
    updated_by: Int
  }

  type TagResponse {
    list: [Tag]
    total: Int!
  }

  type Query {
    tags(
      workspaceId: Int!
      limit: Int!
      offset: Int!
      searchText: String
      orderBy: String
      orderDirection: String
    ): TagResponse

    allTags(workspaceId: Int!): TagResponse

    entityTags(entity_type: String!, entity_id: Int!): [Tag]
  }

  type Mutation {
    createTag(input: TagInput!): ApiResponse

    updateTag(input: TagInput!): ApiResponse

    deleteTag(id: Int!): ApiResponse

    syncEntityTags(input: EntityTagInput!): ApiResponse
  }
`;

export default TagSchema;
