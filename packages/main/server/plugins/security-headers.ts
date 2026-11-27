// Security headers for every response: pages, redirects, API routes, static
// assets and error pages.
//
// This is a plugin on the `request` hook rather than a server middleware:
// the hook runs before every middleware and route, so the headers are also
// set on responses that end early, such as the redirect from `/`.
//
// - Strict-Transport-Security is sent unconditionally. Browsers only honour
//   it over HTTPS and ignore it over plain HTTP (dev server, local docker).
// - The report-only CSP only logs violations to the browser console; they
//   are not collected anywhere (no report-uri / report-to).
//
// Handlers that need a different value set their own header afterwards,
// overwriting this default.

import { setResponseHeaders } from "h3";

const SECURITY_HEADERS = {
  "Strict-Transport-Security": "max-age=31536000",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Content-Security-Policy": "object-src 'none'; base-uri 'self'",
  "Content-Security-Policy-Report-Only": "script-src 'self'",
};

export default defineNitroPlugin((app) => {
  app.hooks.hook("request", (event) => {
    setResponseHeaders(event, SECURITY_HEADERS);
  });
});
