import { gql } from "@apollo/client";

export const GET_TEMPLATES = gql`
  query GetTemplates(
    $templateTypeId: Int!
    $workspaceId: Int!
    $limit: Int
    $offset: Int
    $searchText: String
    $orderBy: String
    $orderDirection: String
    $tagIds: [Int]
  ) {
    getTemplates(
      template_type_id: $templateTypeId
      workspace_id: $workspaceId
      limit: $limit
      offset: $offset
      searchText: $searchText
      orderBy: $orderBy
      orderDirection: $orderDirection
      tag_ids: $tagIds
    ) {
      list {
        id
        template_name
        template_tags
        template_enabled
        tags {
          id
          name
          color
        }
      }
      total
    }
  }
`;

export const GET_TEMPLATE_NAMES = gql`
  query GetTemplateNames($templateTypeId: Int!, $workspaceId: Int!) {
    getTemplateNames(
      template_type_id: $templateTypeId
      workspace_id: $workspaceId
    )
  }
`;

export const CREATE_CX_TEMPLATE = gql`
  mutation CreateTemplate($input: CreateTemplate) {
    createTemplate(input: $input) {
      id
      success
      message
    }
  }
`;

export const UPDATE_TEMPLATE = gql`
  mutation UpdateTemplate($input: UpdateTemplate!) {
    updateTemplate(input: $input) {
      id
      message
      success
    }
  }
`;

export const DELETE_TEMPLATE = gql`
  mutation DeleteTemplate($id: Int!, $workspace_id: Int) {
    deleteTemplate(id: $id, workspace_id: $workspace_id) {
      success
      message
    }
  }
`;

export const GET_CX_TREE_WITH_DETAILS = gql`
  query GetCXTreeWithDetails(
    $workspaceId: Int!
    $templateType: String!
    $tags: [String]
  ) {
    getCXTreeWithDetails(
      workspace_id: $workspaceId
      template_type: $templateType
      tags: $tags
    ) {
      id
      template_name
      template_data
    }
  }
`;

export const GET_ALL_TAGS = gql`
  query GetAllTags($workspaceId: Int!) {
    allTags(workspaceId: $workspaceId) {
      list {
        id
        name
        color
      }
      total
    }
  }
`;

export const CREATE_TAG = gql`
  mutation CreateTag($input: TagInput!) {
    createTag(input: $input) {
      id
      success
      message
    }
  }
`;

export const SYNC_ENTITY_TAGS = gql`
  mutation SyncEntityTags($input: EntityTagInput!) {
    syncEntityTags(input: $input) {
      success
      message
    }
  }
`;

export const GET_TREE_STRUCTURE = gql`
  query GetTreeStructure($templateId: Int) {
    getTreeStructure(template_id: $templateId) {
      template_name
      template_enabled
      template_tags
      template_data
    }
  }
`;

export const UPDATE_TREE_STRUCTURE = gql`
  mutation UpdateTreeStructure($input: UpdateTree) {
    updateTreeStrucuture(input: $input) {
      success
      message
    }
  }
`;

export const GET_TEMPLATE_CONTENT = gql`
  query GetTemplateContent($templateId: Int, $templateContentId: String) {
    getTemplateContent(
      template_id: $templateId
      template_content_id: $templateContentId
    ) {
      id
      workspace_id
      template_id
      template_content_id
      template_content_details
    }
  }
`;

export const GET_ALL_TEMPLATE_CONTENT = gql`
  query GetAllTemplateContent($templateId: Int) {
    getAllTemplateContent(template_id: $templateId) {
      id
      workspace_id
      template_id
      template_content_id
      template_content_details
    }
  }
`;

export const ADD_TEMPLATE_CONTENT = gql`
  mutation AddTemplateContent($input: TemplateDetailsInput) {
    addTemplateContent(input: $input) {
      id
      success
      message
    }
  }
`;

export const UPDATE_TEMPLATE_CONTENT = gql`
  mutation UpdateTemplateContent($input: TemplateDetailsInput) {
    updateTemplateContent(input: $input) {
      id
      success
      message
    }
  }
`;

export const DELETE_TEMPLATE_CONTENT = gql`
  mutation DeleteTemplateContent($input: TemplateDetailsInput) {
    deleteTemplateContent(input: $input) {
      id
      success
      message
    }
  }
`;

export const DELETE_TEMPLATE_DETAIL = gql`
  mutation DeleteTemplateDetail($input: TemplateDetailsInput) {
    deleteTemplateDetail(input: $input) {
      success
      message
    }
  }
`;
