export interface User {
  id: number;
}

export interface Context {
  models: any;
  user: User;
}

export interface Language {
  id?: number;
  name?: string;
  language_code?: string;
  created_by?: number;
  updated_by?: number;
  created_at?: Date;
  updated_at?: Date;
}

export interface UpsertLanguageArgs {
  type: string;
  id?: number;
  name?: string;
  language_code?: string;
}
