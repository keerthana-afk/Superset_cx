import { gql } from "@apollo/client";

export const GET_PROMOTIONS = gql`
  query (
    $offset: Int!
    $limit: Int!
    $search: String
    $orderBy: String
    $orderDirection: String
  ) {
    promotions(
      offset: $offset
      limit: $limit
      search: $search
      orderBy: $orderBy
      orderDirection: $orderDirection
    ) {
      totalCount
      promotions {
        id
        name
        slug
        promotion_type
        audioMappings {
          id
          play_order
          audio_file_id
          language_id
          group_id
        }
      }
    }
  }
`;

export const UPSERT_PROMOTION = gql`
  mutation (
    $type: String!
    $id: ID
    $name: String
    $slug: String
    $promotion_type: String
    $audioMappings: [AudioMappingInput]
    $isDelete: Boolean
    $deletedAudioIds: [ID]
  ) {
    upsertPromotion(
      type: $type
      id: $id
      name: $name
      slug: $slug
      promotion_type: $promotion_type
      audioMappings: $audioMappings
      isDelete: $isDelete
      deletedAudioIds: $deletedAudioIds
    )
  }
`;
// export const AudioMappingInput = gql`
//   input AudioMappingInput {
//     id: Int
//     audio_file_id: Int!
//     play_order: Int!
//     language_id: ID!
//   }
// `;

export const DELETE_PROMOTION = gql`
  mutation deletePromotion($id: ID!) {
    deletePromotion(id: $id)
  }
`;

export const GET_PROMOTION_OPTIONS = gql`
  query {
    getLanguages {
      label
      value
    }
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
