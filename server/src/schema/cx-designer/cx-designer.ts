import { gql } from "graphql-tag";

/**
 * CX Designer — Callbacks, Node Config, System Audio Types
 */
const CxDesignerSchema = gql`
  scalar Date
  scalar JSON

  # ─── Callback ─────────────────────────────────────────────────────
  type Callback {
    id: ID!
    callback_name: String!
    config: JSON
    max_call_tries: Int!
    window_timezone: String!
    call_interval_sec: Int!
    out_of_window: String!
    is_active: Boolean!
    outbound_caller_id: String
    callback_date: JSON
    created_at: Date
    updated_at: Date
    created_by: Int
    updated_by: Int
    creator: Modifier
    updator: Modifier
  }

  type CallbackResult {
    totalCount: Int
    callbacks: [Callback]
  }

  # ─── Node Dictionary ──────────────────────────────────────────────
  type NodeDictionary {
    id: ID!
    name: String!
    type: String!
    content: JSON
    channel: String
    created_at: Date
    updated_at: Date
    creator: Modifier
    updator: Modifier
  }

  type NodeDictionaryResult {
    totalCount: Int
    nodeDictionaries: [NodeDictionary]
  }

  type NodeDictionaryMutationResponse {
    success: Boolean
    message: String
    id: ID
  }

  # ─── Node Property ────────────────────────────────────────────────
  type NodeProperty {
    id: ID!
    property: String!
    property_type: String
    property_label: String
    property_data_type: String
    property_value: String
    property_description: String
    channel: String
    created_at: Date
    updated_at: Date
    creator: Modifier
    updator: Modifier
  }

  type NodePropertyResult {
    totalCount: Int
    nodeProperties: [NodeProperty]
  }

  # ─── System Audio Types ───────────────────────────────────────────
  type SystemAudioType {
    id: ID!
    format: String!
    configs: JSON
    created_at: Date
    updated_at: Date
    creator: Modifier
    updator: Modifier
  }

  # ─── Queries ──────────────────────────────────────────────────────
  type Query {
    callbacks(
      limit: Int
      offset: Int
      searchText: String
      isActive: Boolean
      orderBy: String
      orderDirection: String
    ): CallbackResult

    callback(id: Int!): Callback

    nodeDictionaries(
      limit: Int
      offset: Int
      channel: String
      searchText: String
      type: [String]
      orderBy: String
      orderDirection: String
    ): NodeDictionaryResult

    nodeProperties(
      limit: Int
      offset: Int
      channel: String
      searchText: String
      propertyType: String
    ): NodePropertyResult

    systemAudioTypes: [SystemAudioType]
  }

  # ─── Mutations ────────────────────────────────────────────────────
  type Mutation {
    # Callbacks
    upsertCallback(
      id: Int
      callbackName: String!
      config: JSON
      maxCallTries: Int!
      windowTimezone: String!
      callIntervalSec: Int!
      outOfWindow: String!
      isActive: Boolean
      outboundCallerId: String
      callbackDate: JSON
    ): ApiResponse

    deleteCallback(id: ID!): ApiResponse
    toggleCallback(id: ID!, isActive: Boolean!): ApiResponse

    # Node Dictionary
    upsertNodeDictionary(
      id: Int
      name: String!
      type: String!
      content: JSON!
      channel: String
    ): NodeDictionaryMutationResponse

    deleteNodeDictionary(id: ID!): ApiResponse

    # Node Property
    upsertNodeProperty(
      id: Int
      property: String!
      propertyType: String
      propertyLabel: String
      propertyDataType: String
      propertyValue: String
      propertyDescription: String
      channel: String
    ): ApiResponse

    deleteNodeProperty(id: ID!): ApiResponse

    # System Audio Types
    upsertSystemAudioType(id: Int, format: String!, configs: JSON): ApiResponse
  }
`;

export default CxDesignerSchema;
