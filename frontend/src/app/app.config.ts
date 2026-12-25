import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
  provideZoneChangeDetection,
} from '@angular/core';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';

import { routes } from './app.routes';
import { AppConfigService } from './core/config/app-config.service';
import { authInterceptor } from './core/http/auth.interceptor';
import { errorInterceptor } from './core/http/error.interceptor';
import { TextSizeService } from './core/ui/text-size.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZoneChangeDetection({ eventCoalescing: true }),
    // Runtime settings (API address) must be known before any request is made.
    provideAppInitializer(() => inject(AppConfigService).load()),
    // Apply the saved accessibility text size before the first page renders.
    provideAppInitializer(() => void inject(TextSizeService)),
    provideHttpClient(withInterceptors([authInterceptor, errorInterceptor])),
    // Route and query parameters are bound straight to component inputs (e.g. Viewer.id, Viewer.mode).
    provideRouter(routes, withComponentInputBinding(), withInMemoryScrolling({ scrollPositionRestoration: 'top' })),
  ],
};
