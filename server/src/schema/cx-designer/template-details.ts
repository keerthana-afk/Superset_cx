import { gql } from "graphql-tag";

const TemplateDetailsSchema = gql`
  type TemplateDetail {
    id: Int
    workspace_id: Int
    template_id: Int
    template_content_id: String
    template_content_details: JSON
  }

  input TemplateDetailsInput {
    id: Int
    workspace_id: Int
    template_id: Int
    content_detail_id: String
    template_content_id: String
    template_content_details: JSON
  }

  extend type Query {
    getTemplateContent(
      template_id: Int
      template_content_id: String
    ): TemplateDetail

    getAllTemplateContent(template_id: Int): [TemplateDetail]
  }

  extend type Mutation {
    addTemplateContent(input: TemplateDetailsInput): ApiResponse
    updateTemplateContent(input: TemplateDetailsInput): ApiResponse
    deleteTemplateDetail(input: TemplateDetailsInput): ApiResponse
    deleteTemplateContent(input: TemplateDetailsInput): ApiResponse
  }
`;

export default TemplateDetailsSchema;
