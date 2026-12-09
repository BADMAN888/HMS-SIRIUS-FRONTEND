import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';
import { environment } from './environments/environment';

if (environment.production && (
  typeof window.__SIRIUS_CONFIG__?.apiUrl !== 'string' ||
  !isValidProductionApiUrl(environment.apiUrl)
)) {
  document.body.innerHTML = '<main role="alert" style="font: 16px sans-serif; margin: 3rem auto; max-width: 42rem; line-height: 1.5"><h1>Помилка конфігурації</h1><p>Production API URL відсутній або некоректний. Перевірте runtime-config.js.</p></main>';
} else {
  bootstrapApplication(App, appConfig)
    .catch((err) => console.error(err));
}

function isValidProductionApiUrl(value: string): boolean {
  if (!value) return true; // An empty value intentionally uses the same-origin /api proxy.
  try {
    const url = new URL(value);
    return (url.protocol === 'https:' || url.protocol === 'http:') && !!url.host;
  } catch {
    return false;
  }
}
