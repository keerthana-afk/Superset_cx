export interface User {
  id: number;
}

export interface Context {
  models: any;
  user: User;
}

export interface Outage {
  id?: number;
  name?: string;
  slug?: string;
  created_at?: Date;
  updated_at?: Date;
  created_by?: number;
  updated_by?: number;
  locationMappings?: ActiveOutageLocationMapping[];
}

export interface ActiveOutageLocationMapping {
  id?: number;
  play_order: number;
  location_id?: number;
  from_date?: Date;
  to_date?: Date;
}

export interface UpsertOutageArgs {
  type: string;
  id?: number;
  name?: string;
  slug?: string;
  promotion_type?: string;
  locationMappings?: Array<{
    id?: number;
    play_order: number;
    location_id?: number;
    from_date?: Date;
    to_date?: Date;
  }>;
  isDelete: Boolean;
  deletedLocationIds: [number];
}
