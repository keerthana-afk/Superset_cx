import { gql } from "@apollo/client";

// Stub queries for workflow-module (formerly from AgnoCon workflow-module)
export const GET_SYSTEM_AUDIO_TYPES = gql`
  query GetSystemAudioTypes {
    systemAudioTypes {
      id
      format
      configs
    }
  }
`;

export const GET_NODE_PROPERTIES = gql`
  query GetNodeProperties(
    $limit: Int
    $offset: Int
    $searchText: String
    $propertyType: String
    $channel: String
  ) {
    getNodeProperties: nodeProperties(
      limit: $limit
      offset: $offset
      searchText: $searchText
      propertyType: $propertyType
      channel: $channel
    ) {
      nodeProperties {
        id
        property
        property_type
        property_label
        property_data_type
        property_value
        property_description
        channel
      }
    }
  }
`;

export const GET_TEMPLATE_FORM = gql`
  query GetTemplateForm($id: Int) {
    templateForm(id: $id) {
      id
      name
      template_data
    }
  }
`;
