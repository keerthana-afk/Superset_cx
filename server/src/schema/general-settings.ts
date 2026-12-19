import { gql } from "graphql-tag";

const GeneralSettings = gql`
  type GeneralSettings {
    id: Int
    type: String
    field: String
    value: String
  }

  type Query {
    generalSettings(type: String): [GeneralSettings]
  }

  type BiConnectionResponse {
    success: Boolean!
    message: String
  }

  type BrandingUploadResponse {
    success: Boolean!
    message: String!
    path: String
  }

  type Mutation {
    updateGeneralSettings(
      id: ID
      type: String
      field: String
      value: String!
    ): GeneralSettings

    upsertGeneralSetting(
      id: ID
      type: String!
      field: String
      value: String!
    ): GeneralSettings

    uploadWorkspaceLogo(
      file_name: String!
      base64: String!
      content_type: String
    ): BrandingUploadResponse

    deleteWorkspaceLogo(file_url: String!): BiConnectionResponse

    testBiConnection(
      source: String!
      url: String
      username: String
      password: String
    ): BiConnectionResponse
  }
`;

export default GeneralSettings;
