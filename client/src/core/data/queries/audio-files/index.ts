import { gql } from "@apollo/client";

export const GET_AUDIO_FILE = gql`
  query ($offset: Int!, $limit: Int) {
    audioFiles(
      offset: $offset
      limit: $limit
      orderBy: "file_name"
      orderDirection: "ASC"
    ) {
      totalCount
      audioFiles {
        id
        file_name
        file_path
        file_size
        language_id
        audio_group_id
      }
    }
  }
`;
