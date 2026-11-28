import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import {
  Coordinates,
  LocationResponse
} from '../models/location.model';

@Injectable({
  providedIn: 'root'
})
export class LocationApiService {

  private readonly apiUrl =
    'http://localhost:8000/api/location';

  constructor(
    private readonly http: HttpClient
  ) {}

  reverseGeocode(
    coordinates: Coordinates
  ): Observable<LocationResponse> {

    const params = new HttpParams()
      .set('latitude', coordinates.latitude)
      .set('longitude', coordinates.longitude);

    return this.http.get<LocationResponse>(
      `${this.apiUrl}/reverse`,
      { params }
    );
  }
}
