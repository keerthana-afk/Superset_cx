export interface User {
  id: number;
}

export interface Context {
  models: any;
  user: User;
}

export interface Promotion {
  id?: number;
  name?: string;
  slug?: string;
  created_by?: number;
  updated_by?: number;
  created_at?: Date;
  updated_at?: Date;
  audioMappings?: PromotionAudioMapping[];
}

export interface PromotionAudioMapping {
  audio_file_id: number;
  play_order: number;
  language_id: number;
}

export interface UpsertPromotionArgs {
  type: string;
  id?: number;
  name?: string;
  slug?: string;
  promotion_type?: string;
  audioMappings?: Array<{
    id: number;
    audio_file_id: number;
    play_order: number;
    language_id: number;
  }>;
  isDelete: Boolean;
  deletedAudioIds: [number];
}
