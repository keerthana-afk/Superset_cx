import { gql } from "graphql-tag";

const dropdownSchema = gql`
  type DropdownOption {
    value: ID!
    label: String!
  }

  type ActionOption {
    value: String!
    label: String!
  }

  type Query {
    getRoles: [DropdownOption!]!
    getUsers: [DropdownOption!]!
    getAuditActions(type: String, excludeType: String): [ActionOption!]!

    getCallerNumbers: [DropdownOption!]!
    getCallerIds: [DropdownOption!]!
    getLanguages: [DropdownOption!]!
    getDefaultLanguage: DropdownOption!
    getAudioGroups: [DropdownOption!]!
    getSurveyAgentIds: [DropdownOption!]!
    getSurveyDepartments: [DropdownOption!]!
    getSurveyCustomers: [DropdownOption!]!
    getExitMenus: [DropdownOption!]!
  }
`;
export default dropdownSchema;
