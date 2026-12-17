// API base URL for the customer app.
// Local dev points at the Express API (see delivery-tracker/api). Change to the
// deployed API origin (e.g. https://api.yourdomain.com) for production builds.
export const environment = {
  production: false,
  apiBaseUrl: 'http://localhost:4000',
};
