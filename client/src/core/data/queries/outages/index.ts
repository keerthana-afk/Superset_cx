import { gql } from "@apollo/client";

export const GET_OUTAGES = gql`
  query (
    $limit: Int
    $offset: Int
    $search: String
    $orderBy: String
    $orderDirection: String
  ) {
    outages(
      limit: $limit
      offset: $offset
      search: $search
      orderBy: $orderBy
      orderDirection: $orderDirection
    ) {
      totalCount
      outages {
        id
        name
        slug
        active_outage_count
      }
    }
  }
`;

export const GET_ACTIVE_OUTAGES = gql`
  query ($promotionId: Int) {
    getActiveOutagesByPromotionId(promotionId: $promotionId) {
      id
      play_order
      location_id
      from_date
      to_date
    }
  }
`;
export const GET_OUTAGE_HISTORY = gql`
  query ($limit: Int, $offset: Int, $promotionId: Int) {
    getOutageHistoryByPromotionId(
      limit: $limit
      offset: $offset
      promotionId: $promotionId
    ) {
      id
      play_order
      location_id
      from_date
      to_date
    }
  }
`;
export const UPSERT_OUTAGE = gql`
  mutation (
    $type: String!
    $id: ID
    $name: String
    $slug: String
    $promotion_type: String
    $locationMappings: [LocationMappingInput]!
    $isDelete: Boolean
    $deletedLocationIds: [ID]
  ) {
    upsertOutage(
      type: $type
      id: $id
      name: $name
      slug: $slug
      promotion_type: $promotion_type
      locationMappings: $locationMappings
      isDelete: $isDelete
      deletedLocationIds: $deletedLocationIds
    )
  }
`;

export const LocationAudioMappingInput = gql`
  input LocationMappingInput {
    id: Int
    play_order: Int!
    location_id: Int
    from_date: Date
    to_date: Date
  }
`;

export const DELETE_OUTAGE = gql`
  mutation deleteOutage($id: ID!) {
    deleteOutage(id: $id)
  }
`;
