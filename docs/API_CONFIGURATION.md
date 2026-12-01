# Frontend API configuration

The application uses one API base URL from `src/environments/environment.ts` (development) or `src/environments/environment.prod.ts` (production). All authentication and REST services build their endpoint URLs from this shared value.

## Local development

`ng serve` uses `src/environments/environment.ts`, whose API URL is `http://localhost:8080`. Start the Spring Boot backend on that address before using API-backed screens.

## Staging and production

Production builds load `runtime-config.js` before the Angular application starts. Configure the deployed `runtime-config.js` file as follows:

```js
window.__SIRIUS_CONFIG__ = {
  apiUrl: 'https://the-api-origin-for-this-deployment'
};
```

Replace the example value with the actual API origin for that deployment. The frontend repository does not assume or ship a production domain. The shipped value is an empty string, which makes requests same-origin; in that setup, configure the web server or ingress to reverse-proxy both `/api` and `/auth` to the Spring Boot application.

The production build reads this file at runtime, so the same build artifact can be deployed to staging and production with different API origins. Keep the runtime-config.js file alongside the built `index.html`; do not place secrets in it. API URLs are public browser configuration.

The runtime URL may include a path prefix if the deployment routes the API below a prefix. Trailing slashes are removed before endpoint paths are appended.
