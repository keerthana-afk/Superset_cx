import { ID } from "graphql-ws";

export interface User {
  id: ID;
}

export interface Context {
  models: any;
  user: User;
}

export interface uploadAudioFileArgs {
  language_id?: number;
}
