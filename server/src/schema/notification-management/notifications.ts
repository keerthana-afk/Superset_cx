import { gql } from "graphql-tag";

const Notification = gql`
  directive @auth(requires: [String]!) on FIELD_DEFINITION
  scalar Date

  type Modifier {
    first_name: String
    last_name: String
  }

  type Notification {
    id: Int
    user_id: Int
    type: String!
    message: String!
    status: String
    created_at: Date
    updated_at: Date
    created_by: Int
    updated_by: Int
    creator: Modifier
    updator: Modifier
  }

  type MarkAsReadResponse {
    success: Boolean!
    message: String
  }

  type NotificationsResult {
    readCount: Int
    unreadCount: Int
    totalCount: Int
    notifications: [Notification]
  }

  type Query {
    notifications(limit: Int, offset: Int): NotificationsResult
  }

  type Mutation {
    markAsRead(id: ID): MarkAsReadResponse
  }
`;

export default Notification;
