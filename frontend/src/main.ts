import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { AppComponent } from './app/app.component';

(globalThis as typeof globalThis & {
  CESIUM_BASE_URL: string;
}).CESIUM_BASE_URL = '/assets/cesium/';

bootstrapApplication(AppComponent, appConfig)
  .catch((err) => console.error(err));
