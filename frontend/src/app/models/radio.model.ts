export interface RadioStation {
  station_id: string;
  name: string;

  station_type: string;
  source: string;

  stream_url: string | null;
  homepage: string | null;
  favicon: string | null;

  tags: string[];

  country: string | null;
  state: string | null;
  language: string | null;

  codec: string | null;
  bitrate: number | null;

  is_online: boolean;

  latitude: number | null;
  longitude: number | null;
  distance_m: number | null;
}

export interface RadioStationSearchResponse {
  total: number;
  search_method: string;
  radius_km: number;
  stations: RadioStation[];
}
