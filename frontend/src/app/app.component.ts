import {
  Component,
  ChangeDetectorRef,
  OnDestroy
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { finalize, Subscription } from 'rxjs';

import {
  Coordinates,
  LocationResponse
} from './models/location.model';

import {
  RadioStation,
  RadioStationSearchResponse
} from './models/radio.model';

import { LocationApiService } from './services/location-api.service';
import { RadioApiService } from './services/radio-api.service';
import { GlobeComponent } from './components/globe/globe.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    GlobeComponent
  ],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss'
})
export class AppComponent implements OnDestroy {

  // LOCATION DISCOVERY

  selectedCoordinates?: Coordinates;
  selectedLocation?: LocationResponse;

  isLoadingLocation = false;
  isLoadingStations = false;

  locationError = '';
  radioError = '';

  radioResponse?: RadioStationSearchResponse;

  private locationSubscription?: Subscription;
  private radioSubscription?: Subscription;

  // INTERNET RADIO PLAYER

  currentStation?: RadioStation;

  isPlaying = false;
  isLoadingPlayback = false;

  playbackError = '';

  volume = 0.8;

  private audio?: HTMLAudioElement;

  // AUDIO EVENT HANDLERS

  private readonly handleAudioPlaying = (): void => {
    this.isPlaying = true;
    this.isLoadingPlayback = false;
    this.playbackError = '';

    this.cdr.markForCheck();
  };

  private readonly handleAudioPause = (): void => {
    this.isPlaying = false;

    this.cdr.markForCheck();
  };

  private readonly handleAudioWaiting = (): void => {
    this.isLoadingPlayback = true;

    this.cdr.markForCheck();
  };

  private readonly handleAudioCanPlay = (): void => {
    this.isLoadingPlayback = false;

    this.cdr.markForCheck();
  };

  private readonly handleAudioError = (): void => {
    this.isPlaying = false;
    this.isLoadingPlayback = false;

    this.playbackError =
      'Unable to play this station. The stream may be unavailable or use an unsupported format.';

    this.cdr.markForCheck();
  };

  constructor(
    private readonly locationApiService: LocationApiService,
    private readonly radioApiService: RadioApiService,
    private readonly cdr: ChangeDetectorRef
  ) {}

  /**
   * A station can be played when it has a stream URL.
   */
  canPlayStation(station: RadioStation): boolean {
    return Boolean(station.stream_url?.trim());
  }

  // LOCATION SELECTION

  /**
   * Handles location selection from the Cesium globe.
   */
  onLocationSelected(coordinates: Coordinates): void {

    console.log('Selected coordinates:', coordinates);

    // Cancel previous requests to prevent stale results.
    this.locationSubscription?.unsubscribe();
    this.radioSubscription?.unsubscribe();

    // Stop the currently playing station.
    this.stopPlayback();

    this.selectedCoordinates = coordinates;
    this.selectedLocation = undefined;
    this.radioResponse = undefined;

    this.locationError = '';
    this.radioError = '';

    this.isLoadingLocation = true;
    this.isLoadingStations = false;

    this.cdr.markForCheck();

    this.locationSubscription = this.locationApiService
      .reverseGeocode(coordinates)
      .pipe(
        finalize(() => {
          this.isLoadingLocation = false;
          this.cdr.markForCheck();
        })
      )
      .subscribe({

        next: (location: LocationResponse) => {

          console.log('Location API succeeded:', location);

          this.selectedLocation = location;

          this.cdr.markForCheck();

          this.loadRadioStations(coordinates, location);
        },

        error: (error) => {

          console.error('Location API error:', error);

          this.locationError =
            error.error?.detail ||
            'Unable to identify this location. Please try again.';

          this.cdr.markForCheck();
        }

      });
  }

  // INTERNET RADIO DISCOVERY

  /**
   * Fetches internet radio stations for the selected location.
   */
  private loadRadioStations(
    coordinates: Coordinates,
    location: LocationResponse
  ): void {

    this.radioError = '';
    this.radioResponse = undefined;
    this.isLoadingStations = true;

    this.cdr.markForCheck();

    this.radioSubscription = this.radioApiService
      .getStations(
        coordinates.latitude,
        coordinates.longitude,
        50,
        location.city || location.locality,
        location.state,
        location.country
      )
      .pipe(
        finalize(() => {
          this.isLoadingStations = false;
          this.cdr.markForCheck();
        })
      )
      .subscribe({

        next: (response: RadioStationSearchResponse) => {

          console.log('Internet radio stations received:', response);

          this.radioResponse = response;

          this.cdr.markForCheck();
        },

        error: (error) => {

          console.error('Radio API error:', error);

          this.radioError =
            error.error?.detail ||
            'Unable to retrieve internet radio stations for this location.';

          this.cdr.markForCheck();
        }

      });
  }

  // RADIO PLAYBACK

  /**
   * Creates the HTML audio element and registers its events.
   */
  private initializeAudioPlayer(): void {

    if (this.audio) {
      return;
    }

    this.audio = new Audio();

    this.audio.preload = 'none';
    this.audio.volume = this.volume;

    this.audio.addEventListener(
      'playing',
      this.handleAudioPlaying
    );

    this.audio.addEventListener(
      'pause',
      this.handleAudioPause
    );

    this.audio.addEventListener(
      'waiting',
      this.handleAudioWaiting
    );

    this.audio.addEventListener(
      'canplay',
      this.handleAudioCanPlay
    );

    this.audio.addEventListener(
      'error',
      this.handleAudioError
    );
  }

  /**
   * Starts playback for the selected internet radio station.
   *
   * Clicking the currently selected station toggles playback.
   */
  playStation(station: RadioStation): void {

    if (!this.canPlayStation(station)) {

      this.playbackError =
        'This station does not have a playable internet stream.';

      this.cdr.markForCheck();

      return;
    }

    // Toggle playback when the same station is selected.
    if (
      this.currentStation?.station_id === station.station_id &&
      this.audio
    ) {
      this.togglePlayback();
      return;
    }

    this.initializeAudioPlayer();

    if (!this.audio) {
      return;
    }

    this.playbackError = '';
    this.isPlaying = false;
    this.isLoadingPlayback = true;

    this.currentStation = station;

    this.audio.pause();

    this.audio.src = station.stream_url!.trim();
    this.audio.volume = this.volume;

    this.audio.load();

    this.cdr.markForCheck();

    // Playback is initiated by the user's click.
    this.audio.play().catch((error: unknown) => {

      console.error('Radio playback error:', error);

      this.isPlaying = false;
      this.isLoadingPlayback = false;

      this.playbackError =
        'Playback could not start. The stream may be unavailable, blocked or unsupported by your browser.';

      this.cdr.markForCheck();
    });
  }

  /**
   * Toggles play and pause for the current station.
   */
  togglePlayback(): void {

    if (!this.audio || !this.currentStation) {
      return;
    }

    this.playbackError = '';

    if (this.audio.paused) {

      this.isLoadingPlayback = true;

      this.audio.play().catch((error: unknown) => {

        console.error('Unable to resume playback:', error);

        this.isPlaying = false;
        this.isLoadingPlayback = false;

        this.playbackError =
          'Unable to resume this station. Please try again.';

        this.cdr.markForCheck();
      });

    } else {

      this.audio.pause();

      this.isPlaying = false;
      this.isLoadingPlayback = false;
    }

    this.cdr.markForCheck();
  }

  /**
   * Stops playback and clears the current station.
   */
  stopPlayback(): void {

    if (this.audio) {

      this.audio.pause();

      this.audio.removeAttribute('src');

      this.audio.load();
    }

    this.currentStation = undefined;

    this.isPlaying = false;
    this.isLoadingPlayback = false;

    this.playbackError = '';

    this.cdr.markForCheck();
  }

  /**
   * Updates the player volume.
   * Expected range: 0 to 1.
   */
  setVolume(value: number): void {

    this.volume = Math.max(0, Math.min(1, value));

    if (this.audio) {
      this.audio.volume = this.volume;
    }

    this.cdr.markForCheck();
  }

  // COMPONENT CLEANUP

  /**
   * Removes subscriptions and audio resources
   * when the component is destroyed.
   */
  ngOnDestroy(): void {

    this.locationSubscription?.unsubscribe();

    this.radioSubscription?.unsubscribe();

    if (this.audio) {

      this.audio.removeEventListener(
        'playing',
        this.handleAudioPlaying
      );

      this.audio.removeEventListener(
        'pause',
        this.handleAudioPause
      );

      this.audio.removeEventListener(
        'waiting',
        this.handleAudioWaiting
      );

      this.audio.removeEventListener(
        'canplay',
        this.handleAudioCanPlay
      );

      this.audio.removeEventListener(
        'error',
        this.handleAudioError
      );

      this.audio.pause();

      this.audio.removeAttribute('src');

      this.audio.load();

      this.audio = undefined;
    }
  }
}
