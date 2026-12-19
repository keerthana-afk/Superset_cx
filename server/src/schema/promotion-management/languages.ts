import { gql } from "graphql-tag";

const LanguageSchema = gql`
  directive @auth(requires: [String]!) on FIELD_DEFINITION
  scalar Date

  type Language {
    id: Int!
    name: String!
    language_code: String!
    created_at: Date
    updated_at: Date
    created_by: Int
    updated_by: Int
  }

  type LanguageResult {
    languages: [Language!]!
    totalCount: Int
  }

  type Query {
    languages(
      limit: Int
      offset: Int
      search: String
      existingIds: [Int]
    ): LanguageResult!
    getActiveLanguages(limit: Int, offset: Int, search: String): LanguageResult!
  }

  type Mutation {
    upsertLanguage(
      type: String!
      id: ID
      name: String!
      language_code: String!
    ): Boolean
    deleteLanguage(id: ID!): Boolean
  }
`;

export default LanguageSchema;
