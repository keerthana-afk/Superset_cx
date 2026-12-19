import { gql } from "@apollo/client";

export const GET_SHORT_NOTIFICATIONS = gql`
  query ($limit: Int, $offset: Int) {
    notifications(limit: $limit, offset: $offset) {
      unreadCount
      totalCount
      notifications {
        id
        message
        status
        created_at
      }
    }
  }
`;

export const MARK_AS_READ = gql`
  mutation ($id: ID) {
    markAsRead(id: $id) {
      success
      message
    }
  }
`;
