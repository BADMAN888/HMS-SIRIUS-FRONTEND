export const environment = {
  production: true,
  apiUrl: (window.__SIRIUS_CONFIG__?.apiUrl ?? '').replace(/\/+$/, '')
};
