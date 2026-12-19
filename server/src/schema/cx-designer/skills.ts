import { gql } from "graphql-tag";

/**
 * CX Designer — Skills GraphQL Schema
 * Covers: skill_profiles, skills, skill_groups, skill_group_skills, agent_skill_mappings
 */
const SkillsSchema = gql`
  scalar Date
  scalar JSON

  # ─── Skill Profile ────────────────────────────────────────────────
  type SkillProfile {
    id: ID!
    name: String!
    config: JSON
    skills_count: Int
    created_at: Date
    updated_at: Date
    created_by: Int
    updated_by: Int
    creator: Modifier
    updator: Modifier
  }

  type SkillProfileResult {
    totalCount: Int
    skillProfiles: [SkillProfile]
  }

  # ─── Skill ────────────────────────────────────────────────────────
  type Skill {
    id: ID!
    name: String!
    number: String!
    workflow_type_id: Int
    skill_profile_id: Int!
    skill_id: String
    created_at: Date
    updated_at: Date
    created_by: Int
    updated_by: Int
    skill_profile: SkillProfile
    workflow_type: WorkflowType
    creator: Modifier
    updator: Modifier
  }

  type SkillResult {
    totalCount: Int
    skills: [Skill]
  }

  # ─── Skill Group ──────────────────────────────────────────────────
  type SkillGroup {
    id: ID!
    group_name: String!
    group_description: String
    skills_count: Int
    created_at: Date
    updated_at: Date
    created_by: Int
    updated_by: Int
    creator: Modifier
    updator: Modifier
    skill_group_skills: [SkillGroupSkill]
  }

  type SkillGroupResult {
    totalCount: Int
    skillGroups: [SkillGroup]
  }

  type SkillGroupSkill {
    id: ID!
    group_id: Int!
    skill_id: Int!
    skill: Skill
    created_at: Date
  }

  # ─── Agent Skill Mapping ──────────────────────────────────────────
  type AgentSkillMapping {
    id: ID!
    user_id: Int!
    skill_id: Int!
    tier: Int!
    weight: Int!
    skill: Skill
    created_at: Date
    updated_at: Date
  }

  type AgentSkillMappingResult {
    totalCount: Int
    mappings: [AgentSkillMapping]
  }

  # ─── Queries ──────────────────────────────────────────────────────
  type Query {
    skillProfiles(
      limit: Int
      offset: Int
      searchText: String
      orderBy: String
      orderDirection: String
    ): SkillProfileResult

    skills(
      limit: Int
      offset: Int
      searchText: String
      skillProfileId: Int
      orderBy: String
      orderDirection: String
    ): SkillResult

    skill(id: Int!): Skill

    skillGroups(
      limit: Int
      offset: Int
      searchText: String
      orderBy: String
      orderDirection: String
    ): SkillGroupResult

    skillGroup(id: Int!): SkillGroup

    agentSkillMappings(userId: Int, skillId: Int): AgentSkillMappingResult
  }

  # ─── Mutations ────────────────────────────────────────────────────
  type Mutation {
    # Skill Profiles
    upsertSkillProfile(id: Int, name: String!, config: JSON!): ApiResponse

    deleteSkillProfile(id: ID!): ApiResponse

    # Skills
    upsertSkill(
      id: Int
      name: String!
      number: String!
      skillProfileId: Int!
      workflowTypeId: Int
      skillId: String
    ): ApiResponse

    deleteSkill(id: ID!): ApiResponse

    # Skill Groups
    upsertSkillGroup(
      id: Int
      groupName: String!
      groupDescription: String
    ): ApiResponse

    deleteSkillGroup(id: ID!): ApiResponse

    # Skill ↔ Group assignments
    addSkillToGroup(groupId: Int!, skillId: Int!): ApiResponse
    removeSkillFromGroup(id: ID!): ApiResponse

    # Agent ↔ Skill assignments
    upsertAgentSkillMapping(
      id: Int
      userId: Int!
      skillId: Int!
      tier: Int!
      weight: Int!
    ): ApiResponse

    deleteAgentSkillMapping(id: ID!): ApiResponse
  }
`;

export default SkillsSchema;
