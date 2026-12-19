export interface User {
  id: number;
}

export interface Context {
  models: any;
  user: User;
}

export interface Location {
  id?: number;
  location_name?: string;
  prompt_id?: string;
  created_by?: number;
  updated_by?: number;
  created_at?: Date;
  updated_at?: Date;
  audioMappings?: LocationAudioMapping[];
}

export interface LocationAudioMapping {
  id?: number;
  language_id: number;
  audio_file_id: number;
}

export interface UpsertLocationArgs {
  type: string;
  id?: number;
  location_name?: string;
  prompt_id?: string;
  audioMappings?: Array<{
    id?: number;
    language_id: number;
    audio_file_id: number;
  }>;
  isDelete: Boolean;
  deletedAudioIds: [number];
}
