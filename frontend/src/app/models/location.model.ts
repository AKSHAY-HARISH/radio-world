export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface LocationResponse {
  latitude: number;
  longitude: number;

  locality: string | null;
  city: string | null;
  state: string | null;
  country: string | null;

  display_name: string;
}
