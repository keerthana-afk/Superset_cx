import { gql } from "@apollo/client";

// ─── Skill Profiles ────────────────────────────────────────────────
export const GET_SKILL_PROFILES = gql`
  query GetSkillProfiles(
    $limit: Int
    $offset: Int
    $searchText: String
    $orderBy: String
    $orderDirection: String
  ) {
    skillProfiles(
      limit: $limit
      offset: $offset
      searchText: $searchText
      orderBy: $orderBy
      orderDirection: $orderDirection
    ) {
      totalCount
      skillProfiles {
        id
        name
        config
        created_at
        updated_at
        creator {
          first_name
          last_name
        }
        updator {
          first_name
          last_name
        }
      }
    }
  }
`;

export const UPSERT_SKILL_PROFILE = gql`
  mutation UpsertSkillProfile($id: Int, $name: String!, $config: JSON!) {
    upsertSkillProfile(id: $id, name: $name, config: $config) {
      success
      message
    }
  }
`;

export const DELETE_SKILL_PROFILE = gql`
  mutation DeleteSkillProfile($id: ID!) {
    deleteSkillProfile(id: $id) {
      success
      message
    }
  }
`;

// ─── Skills ────────────────────────────────────────────────────────
export const GET_SKILLS = gql`
  query GetSkills(
    $limit: Int
    $offset: Int
    $searchText: String
    $skillProfileId: Int
    $orderBy: String
    $orderDirection: String
  ) {
    skills(
      limit: $limit
      offset: $offset
      searchText: $searchText
      skillProfileId: $skillProfileId
      orderBy: $orderBy
      orderDirection: $orderDirection
    ) {
      totalCount
      skills {
        id
        name
        number
        skill_id
        created_at
        updated_at
        skill_profile {
          id
          name
        }
        workflow_type {
          id
          name
        }
        creator {
          first_name
          last_name
        }
        updator {
          first_name
          last_name
        }
      }
    }
  }
`;

export const UPSERT_SKILL = gql`
  mutation UpsertSkill(
    $id: Int
    $name: String!
    $number: String!
    $skillProfileId: Int!
    $workflowTypeId: Int
    $skillId: String
  ) {
    upsertSkill(
      id: $id
      name: $name
      number: $number
      skillProfileId: $skillProfileId
      workflowTypeId: $workflowTypeId
      skillId: $skillId
    ) {
      success
      message
    }
  }
`;

export const DELETE_SKILL = gql`
  mutation DeleteSkill($id: ID!) {
    deleteSkill(id: $id) {
      success
      message
    }
  }
`;

// ─── Skill Groups ──────────────────────────────────────────────────
export const GET_SKILL_GROUPS = gql`
  query GetSkillGroups(
    $limit: Int
    $offset: Int
    $searchText: String
    $orderBy: String
    $orderDirection: String
  ) {
    skillGroups(
      limit: $limit
      offset: $offset
      searchText: $searchText
      orderBy: $orderBy
      orderDirection: $orderDirection
    ) {
      totalCount
      skillGroups {
        id
        group_name
        group_description
        created_at
        updated_at
        creator {
          first_name
          last_name
        }
        updator {
          first_name
          last_name
        }
        skill_group_skills {
          id
          skill_id
          skill {
            id
            name
            number
          }
        }
      }
    }
  }
`;

export const UPSERT_SKILL_GROUP = gql`
  mutation UpsertSkillGroup(
    $id: Int
    $groupName: String!
    $groupDescription: String
  ) {
    upsertSkillGroup(
      id: $id
      groupName: $groupName
      groupDescription: $groupDescription
    ) {
      success
      message
    }
  }
`;

export const DELETE_SKILL_GROUP = gql`
  mutation DeleteSkillGroup($id: ID!) {
    deleteSkillGroup(id: $id) {
      success
      message
    }
  }
`;

export const ADD_SKILL_TO_GROUP = gql`
  mutation AddSkillToGroup($groupId: Int!, $skillId: Int!) {
    addSkillToGroup(groupId: $groupId, skillId: $skillId) {
      success
      message
    }
  }
`;

export const REMOVE_SKILL_FROM_GROUP = gql`
  mutation RemoveSkillFromGroup($id: ID!) {
    removeSkillFromGroup(id: $id) {
      success
      message
    }
  }
`;

// ─── Callbacks ─────────────────────────────────────────────────────
export const GET_CALLBACKS = gql`
  query GetCallbacks(
    $limit: Int
    $offset: Int
    $searchText: String
    $isActive: Boolean
    $orderBy: String
    $orderDirection: String
  ) {
    callbacks(
      limit: $limit
      offset: $offset
      searchText: $searchText
      isActive: $isActive
      orderBy: $orderBy
      orderDirection: $orderDirection
    ) {
      totalCount
      callbacks {
        id
        callback_name
        max_call_tries
        window_timezone
        call_interval_sec
        out_of_window
        is_active
        outbound_caller_id
        config
        callback_date
        created_at
        updated_at
        creator {
          first_name
          last_name
        }
        updator {
          first_name
          last_name
        }
      }
    }
  }
`;

export const GET_CALLBACK = gql`
  query GetCallback($id: Int!) {
    callback(id: $id) {
      id
      callback_name
      config
      max_call_tries
      window_timezone
      call_interval_sec
      out_of_window
      is_active
      outbound_caller_id
      callback_date
    }
  }
`;

export const UPSERT_CALLBACK = gql`
  mutation UpsertCallback(
    $id: Int
    $callbackName: String!
    $config: JSON
    $maxCallTries: Int!
    $windowTimezone: String!
    $callIntervalSec: Int!
    $outOfWindow: String!
    $isActive: Boolean
    $outboundCallerId: String
    $callbackDate: JSON
  ) {
    upsertCallback(
      id: $id
      callbackName: $callbackName
      config: $config
      maxCallTries: $maxCallTries
      windowTimezone: $windowTimezone
      callIntervalSec: $callIntervalSec
      outOfWindow: $outOfWindow
      isActive: $isActive
      outboundCallerId: $outboundCallerId
      callbackDate: $callbackDate
    ) {
      success
      message
    }
  }
`;

export const DELETE_CALLBACK = gql`
  mutation DeleteCallback($id: ID!) {
    deleteCallback(id: $id) {
      success
      message
    }
  }
`;

export const TOGGLE_CALLBACK = gql`
  mutation ToggleCallback($id: ID!, $isActive: Boolean!) {
    toggleCallback(id: $id, isActive: $isActive) {
      success
      message
    }
  }
`;

// ─── Node Config ───────────────────────────────────────────────────
export const GET_NODE_DICTIONARIES = gql`
  query GetNodeDictionariesList(
    $limit: Int
    $offset: Int
    $channel: String
    $searchText: String
  ) {
    nodeDictionaries(
      limit: $limit
      offset: $offset
      channel: $channel
      searchText: $searchText
    ) {
      totalCount
      nodeDictionaries {
        id
        name
        type
        content
        channel
        created_at
        updated_at
      }
    }
  }
`;

export const UPSERT_NODE_DICTIONARY = gql`
  mutation UpsertNodeDictionary(
    $id: Int
    $name: String!
    $type: String!
    $content: JSON!
    $channel: String
  ) {
    upsertNodeDictionary(
      id: $id
      name: $name
      type: $type
      content: $content
      channel: $channel
    ) {
      success
      message
    }
  }
`;

export const DELETE_NODE_DICTIONARY = gql`
  mutation DeleteNodeDictionary($id: ID!) {
    deleteNodeDictionary(id: $id) {
      success
      message
    }
  }
`;

export const GET_NODE_PROPERTIES = gql`
  query GetNodePropertiesList(
    $limit: Int
    $offset: Int
    $channel: String
    $searchText: String
  ) {
    nodeProperties(
      limit: $limit
      offset: $offset
      channel: $channel
      searchText: $searchText
    ) {
      totalCount
      nodeProperties {
        id
        property
        property_type
        property_label
        property_data_type
        property_value
        property_description
        channel
        created_at
        updated_at
      }
    }
  }
`;

export const UPSERT_NODE_PROPERTY = gql`
  mutation UpsertNodeProperty(
    $id: Int
    $property: String!
    $propertyType: String
    $propertyLabel: String
    $propertyDataType: String
    $propertyValue: String
    $propertyDescription: String
    $channel: String
  ) {
    upsertNodeProperty(
      id: $id
      property: $property
      propertyType: $propertyType
      propertyLabel: $propertyLabel
      propertyDataType: $propertyDataType
      propertyValue: $propertyValue
      propertyDescription: $propertyDescription
      channel: $channel
    ) {
      success
      message
    }
  }
`;

export const DELETE_NODE_PROPERTY = gql`
  mutation DeleteNodeProperty($id: ID!) {
    deleteNodeProperty(id: $id) {
      success
      message
    }
  }
`;
