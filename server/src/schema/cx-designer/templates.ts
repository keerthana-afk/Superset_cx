import { gql } from "graphql-tag";

const TemplatesSchema = gql`
  scalar JSON

  type Template {
    id: Int
    workspace_id: Int
    template_type_id: Int
    template_name: String
    template_data: JSON
    template_tags: JSON
    template_enabled: Boolean
    tags: [Tag]
  }

  type TemplateResponse {
    list: [Template]
    total: Int!
  }

  type TreeResponse {
    template_data: JSON
    template_name: String
    template_enabled: Boolean
    template_tags: JSON
  }

  input UpdateTree {
    workspace_id: Int
    template_data: JSON
    template_id: Int
    new_content: [String]
    is_content_added: Boolean
  }

  input UpdateTemplate {
    id: Int!
    workspace_id: Int
    template_name: String
    template_tags: [String]
    template_enabled: Boolean
    tag_ids: [Int]
  }

  input CreateTemplate {
    id: Int
    workspace_id: Int
    template_name: String
    root_name: String
    template_type_id: Int
    template_data: JSON
    template_tags: JSON
    template_enabled: Boolean
    tag_ids: [Int]
  }

  type FullTreeResponse {
    id: Int
    template_name: String
    template_data: JSON
  }

  type Query {
    getTemplates(
      template_type_id: Int!
      workspace_id: Int!
      limit: Int
      offset: Int
      searchText: String
      orderBy: String
      orderDirection: String
      tag_ids: [Int]
    ): TemplateResponse

    getTreeStructure(template_id: Int): TreeResponse

    getCXTreeWithDetails(
      workspace_id: Int!
      template_type: String!
      tags: [String]
    ): [FullTreeResponse]

    getTemplateNames(template_type_id: Int!, workspace_id: Int!): [String]
  }

  type Mutation {
    createTemplate(input: CreateTemplate): ApiResponse

    updateTreeStrucuture(input: UpdateTree): ApiResponse

    updateTemplate(input: UpdateTemplate): ApiResponse

    deleteTemplate(id: Int!, workspace_id: Int): ApiResponse
  }
`;

export default TemplatesSchema;
