export interface User {
  id: number;
}

export interface Context {
  models: any;
  user: User;
}

export interface GeneralSettings {
  id: number;
  type: String;
  field: String;
  value: String;
  created_at: Date;
  updated_at: Date;
  created_by: number;
  updated_by: number;
}

export interface UpdateGeneralSettingsArgs {
  id: number;
  type: string;
  field: string;
  value: string;
}
