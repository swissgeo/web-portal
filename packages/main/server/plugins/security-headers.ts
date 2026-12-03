// Security headers for every response: pages, redirects, API routes, static
// assets and error pages.
// On app-level errors, cloudfront might replace some headers.

// This is a plugin on the `request` hook rather than a server middleware:
// the hook runs before every middleware and route, so the headers are also
// set on responses that end early, such as the redirect from `/`.

// - Strict-Transport-Security is sent unconditionally. Browsers only honour
//   it over HTTPS and ignore it over plain HTTP (dev server, local docker).

// - The report-only CSP only logs violations to the browser console; they
//   are not collected anywhere (no report-uri / report-to).

// - `frame-ancestors 'none'` stops other origins from embedding our pages when
//   not in an embed page.
// - We make the decision not to set the `frame-ancestors '*'` attribute on
//   embed pages, as it could block some embed on local html files, as it only
//   checks and allow network schemes

// Handlers that need a different value set their own header afterwards,
// overwriting this default.

import { VALID_LOCALES } from "@swissgeo/shared";
import { getRequestURL, setResponseHeaders } from "h3";

const DEFAULT_CSP =
  "object-src 'none'; base-uri 'self'; frame-ancestors 'none'";
const EMBED_CSP = "object-src 'none'; base-uri 'self'";

const SECURITY_HEADERS = {
  "Strict-Transport-Security": "max-age=31536000",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Content-Security-Policy": DEFAULT_CSP,
};

const EMBED_PATH = new RegExp(`^/(?:(?:${VALID_LOCALES.join("|")})/)?embed/?$`);

// Original path of the request
function requestedPathname(url: URL): string {
  if (url.pathname !== "/__nuxt_error") {
    return url.pathname;
  }
  return url.searchParams.get("url")?.split(/[?#]/, 1)[0] ?? url.pathname;
}

function isEmbedPage(url: URL): boolean {
  return EMBED_PATH.test(requestedPathname(url));
}

// The landing page loads the Matomo script from the Matomo server
function reportOnlyScriptSrc(matomoUrl: string): string {
  if (!URL.canParse(matomoUrl)) {
    return "script-src 'self'";
  }
  return `script-src 'self' ${new URL(matomoUrl).origin}`;
}

export default defineNitroPlugin((app) => {
  const reportOnlyCsp = reportOnlyScriptSrc(
    useRuntimeConfig().public.matomo.url,
  );
  app.hooks.hook("request", (event) => {
    const security_headers = {
      ...SECURITY_HEADERS,
      "Content-Security-Policy-Report-Only": reportOnlyCsp,
    };
    if (isEmbedPage(getRequestURL(event))) {
      security_headers["Content-Security-Policy"] = EMBED_CSP;
    }
    setResponseHeaders(event, security_headers);
  });
});
