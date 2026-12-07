import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';
// Catch the browser's install prompt early, for "Weka kwenye simu".
import './app/Utils/services/home-screen';

bootstrapApplication(App, appConfig)
  .catch((err) => console.error(err));
