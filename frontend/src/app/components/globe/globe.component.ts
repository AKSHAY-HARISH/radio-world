import {
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
  NgZone,
  OnDestroy,
  Output,
  ViewChild
} from '@angular/core';

import {
  Viewer,
  Ion,
  Cartesian2,
  Cartesian3,
  Cartographic,
  Math as CesiumMath,
  ScreenSpaceEventHandler,
  ScreenSpaceEventType,
  UrlTemplateImageryProvider,
  Credit,
  EllipsoidTerrainProvider,
  Color
} from 'cesium';

import { Coordinates } from '../../models/location.model';

@Component({
  selector: 'app-globe',
  standalone: true,
  template: `
    <div #globeContainer class="globe-container"></div>
  `,
  styles: [`
    :host {
      display: block;
      width: 100%;
      height: 100%;
      min-height: 500px;
    }

    .globe-container {
      width: 100%;
      height: 100%;
      min-height: 500px;
      overflow: hidden;
      background: #020611;
    }
  `]
})
export class GlobeComponent implements AfterViewInit, OnDestroy {

  @ViewChild('globeContainer', { static: true })
  globeContainer!: ElementRef<HTMLDivElement>;

  @Output()
  locationSelected = new EventEmitter<Coordinates>();

  private viewer?: Viewer;

  private screenSpaceHandler?: ScreenSpaceEventHandler;

  constructor(
    private readonly ngZone: NgZone
  ) {}

  /**
   * Initialize Cesium after the component view is ready.
   */
  ngAfterViewInit(): void {
    this.initializeGlobe();
  }

  /**
   * Initialize the Cesium globe.
   */
  private initializeGlobe(): void {

    Ion.defaultAccessToken = '';

    this.viewer = new Viewer(
      this.globeContainer.nativeElement,
      {
        animation: false,
        timeline: false,
        baseLayerPicker: false,
        geocoder: false,
        homeButton: false,
        sceneModePicker: false,
        navigationHelpButton: false,
        fullscreenButton: false,
        infoBox: false,
        selectionIndicator: false,
        shouldAnimate: true,
        baseLayer: false,
        terrainProvider: new EllipsoidTerrainProvider()
      }
    );

    // Remove default imagery layers.
    this.viewer.imageryLayers.removeAll();

    // ---------------------------------------------
    // 1. SATELLITE IMAGERY
    // ---------------------------------------------

    const satelliteProvider = new UrlTemplateImageryProvider({
      url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',

      credit: new Credit(
        'Imagery © Esri, Maxar, Earthstar Geographics'
      ),

      maximumLevel: 19
    });

    this.viewer.imageryLayers.addImageryProvider(
      satelliteProvider
    );

    // ---------------------------------------------
    // 2. GEOGRAPHICAL LABELS
    // ---------------------------------------------
    // Transparent reference layer placed above
    // satellite imagery to display city and country names.

    const labelsProvider = new UrlTemplateImageryProvider({
      url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',

      credit: new Credit(
        'Geographical labels © Esri'
      ),

      maximumLevel: 19
    });

    this.viewer.imageryLayers.addImageryProvider(
      labelsProvider
    );

    // ---------------------------------------------
    // 3. GLOBE APPEARANCE
    // ---------------------------------------------

    const scene = this.viewer.scene;

    // Dark outer space background.
    scene.backgroundColor =
      Color.fromCssColorString('#020611');

    // Keep globe visible.
    scene.globe.show = true;

    // Disable sunlight-based day/night shading.
    // This keeps the entire globe illuminated.
    scene.globe.enableLighting = false;

    // Base colour for areas without imagery.
    scene.globe.baseColor =
      Color.fromCssColorString('#101b2b');

    // Enable atmospheric effects.
    scene.skyAtmosphere && (scene.skyAtmosphere.show = true);

    scene.globe.showGroundAtmosphere = true;

    scene.globe.atmosphereBrightnessShift = 0.2;

    // ---------------------------------------------
    // 4. INITIAL CAMERA POSITION
    // ---------------------------------------------

    this.viewer.camera.setView({
      destination: Cartesian3.fromDegrees(
        78.9629,
        20.5937,
        14000000
      )
    });

    // ---------------------------------------------
    // 5. REGISTER GLOBE CLICK EVENTS
    // ---------------------------------------------

    this.registerGlobeClickHandler();
  }

  /**
   * Register click events on the globe.
   */
  private registerGlobeClickHandler(): void {

    if (!this.viewer) {
      return;
    }

    this.screenSpaceHandler = new ScreenSpaceEventHandler(
      this.viewer.scene.canvas
    );

    this.screenSpaceHandler.setInputAction(
      (movement: { position: Cartesian2 }) => {

        if (!this.viewer) {
          return;
        }

        // Convert mouse position into globe coordinates.
        const cartesian = this.viewer.camera.pickEllipsoid(
          movement.position,
          this.viewer.scene.globe.ellipsoid
        );

        // Ignore clicks outside the globe.
        if (!cartesian) {
          return;
        }

        // Convert Cartesian coordinates to geographic coordinates.
        const cartographic = Cartographic.fromCartesian(
          cartesian
        );

        const latitude = CesiumMath.toDegrees(
          cartographic.latitude
        );

        const longitude = CesiumMath.toDegrees(
          cartographic.longitude
        );

        const coordinates: Coordinates = {
          latitude,
          longitude
        };

        // Display selected location marker.
        this.addSelectedLocationMarker(cartesian);

        // Emit event inside Angular zone.
        this.ngZone.run(() => {
          this.locationSelected.emit(coordinates);
        });

      },
      ScreenSpaceEventType.LEFT_CLICK
    );
  }

  /**
   * Add a marker and label at the selected location.
   */
  private addSelectedLocationMarker(
    position: Cartesian3
  ): void {

    if (!this.viewer) {
      return;
    }

    // Remove previous selected marker.
    this.viewer.entities.removeById(
      'selected-location'
    );

    // Add new selected location marker.
    this.viewer.entities.add({

      id: 'selected-location',

      position,

      point: {
        pixelSize: 13,
        color: Color.CYAN,
        outlineColor: Color.WHITE,
        outlineWidth: 2,
        disableDepthTestDistance: Number.POSITIVE_INFINITY
      },

      label: {
        text: 'SELECTED LOCATION',
        font: 'bold 12px sans-serif',
        fillColor: Color.CYAN,
        outlineColor: Color.BLACK,
        outlineWidth: 3,
        style: 2,
        pixelOffset: new Cartesian2(0, -25),
        disableDepthTestDistance: Number.POSITIVE_INFINITY
      }
    });
  }

  /**
   * Move camera to a selected location.
   */
  flyTo(coordinates: Coordinates): void {

    if (!this.viewer) {
      return;
    }

    this.viewer.camera.flyTo({

      destination: Cartesian3.fromDegrees(
        coordinates.longitude,
        coordinates.latitude,
        1500000
      ),

      duration: 2
    });
  }

  /**
   * Clean up Cesium resources.
   */
  ngOnDestroy(): void {

    if (this.screenSpaceHandler) {
      this.screenSpaceHandler.destroy();
      this.screenSpaceHandler = undefined;
    }

    if (this.viewer && !this.viewer.isDestroyed()) {
      this.viewer.destroy();
      this.viewer = undefined;
    }
  }
}
