import { ApplicationConfig, LOCALE_ID, provideBrowserGlobalErrorListeners } from '@angular/core';
import { registerLocaleData } from '@angular/common';
import localeUk from '@angular/common/locales/uk';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { RouteReuseStrategy, provideRouter } from '@angular/router';
import { MAT_ICON_DEFAULT_OPTIONS } from '@angular/material/icon';
import { routes } from './app.routes';
import { authInterceptor } from './core/interceptors/auth-interceptor';
import { PreserveTabRouteReuseStrategy } from './core/routing/preserve-tab-route-reuse-strategy';

registerLocaleData(localeUk);

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    {
      provide: MAT_ICON_DEFAULT_OPTIONS,
      useValue: { fontSet: 'material-symbols-outlined' }
    },
    {
      provide: LOCALE_ID,
      useValue: 'uk'
    },
    provideHttpClient(
      withInterceptors([authInterceptor])
    ),
    provideRouter(routes),
    { provide: RouteReuseStrategy, useClass: PreserveTabRouteReuseStrategy },
    { provide: PreserveTabRouteReuseStrategy, useExisting: RouteReuseStrategy }
  ]
};
