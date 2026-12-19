import { gql } from "@apollo/client";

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

export const GET_SMS_TEMPLATES = gql`
  query {
    dummy
  }
`;
export const GET_ALL_TEMPLATE_CONTENT = gql`
  query {
    dummy
  }
`;
export const getVisitorId = () => "visitor-123";
export const getCurrentNodeSnapshot = (...args: any[]) => ({});
export const formatFileName = (name: string) => name || "";
export const parseServerDate = (date: any) => date;
export const formatServerDateLocal = (date: any, format?: string) => date;
