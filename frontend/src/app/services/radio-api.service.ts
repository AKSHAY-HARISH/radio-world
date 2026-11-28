import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { RadioStationSearchResponse } from '../models/radio.model';

@Injectable({
  providedIn: 'root'
})
export class RadioApiService {

  private readonly http = inject(HttpClient);

  private readonly apiUrl =
    'http://localhost:8000/api/radio/stations';

  getStations(
    latitude: number,
    longitude: number,
    radiusKm: number = 50,
    city?: string | null,
    state?: string | null,
    country?: string | null
  ): Observable<RadioStationSearchResponse> {

    let params = new HttpParams()
      .set('latitude', latitude)
      .set('longitude', longitude)
      .set('radius_km', radiusKm);

    if (city) {
      params = params.set('city', city);
    }

    if (state) {
      params = params.set('state', state);
    }

    if (country) {
      params = params.set('country', country);
    }

    return this.http.get<RadioStationSearchResponse>(
      this.apiUrl,
      { params }
    );
  }
}