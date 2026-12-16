// https://nuxt.com/docs/api/configuration/nuxt-config
import { execSync } from "node:child_process";
import { randomUUID } from "node:crypto";

import "./server/instrumentation";

function getGitCommit() {
  try {
    return (
      process.env.GIT_COMMIT ??
      execSync("git rev-parse --short HEAD").toString().trim()
    );
  } catch {
    // git not available at build time
    return "unknown";
  }
}

function getVersion() {
  return process.env.VERSION ?? getGitCommit();
}

const buildTime = new Date().toISOString();
// NUXT always force NODE_ENV to production so we cannot use it to make a development build with
// source map, therefore using our own DEVELOPMENT_BUILD environment variable
const isDevelopment = process.env.DEVELOPMENT_BUILD === "1";
process.env.NODE_ENV = isDevelopment ? "dev" : process.env.NODE_ENV;

export default defineNuxtConfig({
  $production: {
    app: {
      // Cached assets can outlive a deployment and mix old CSS with new pages.
      // Give each build its own asset directory to prevent cache reuse across builds.
      buildAssetsDir: `/_nxt/${randomUUID()}/`,
    },
  },
  app: {
    buildAssetsDir: "/_nxt/",
    keepalive: true,
    head: {
      // Android: fit the page above the keyboard. iOS ignores this.
      // app.vue overrides this when the mobile UI is off.
      viewport:
        "width=device-width, initial-scale=1, interactive-widget=resizes-content",
    },
  },
  typescript: {
    tsConfig: {
      include: ["**/__tests__/**/*"],
    },
  },
  compatibilityDate: "2025-07-15",
  devtools: { enabled: isDevelopment },
  dev: isDevelopment,
  build: {
    transpile: [],
  },
  modules: [
    "@nuxt/eslint",
    "@nuxt/test-utils",
    "@nuxt/test-utils/module",
    "@pinia/nuxt",
    "@nuxtjs/i18n",
    "@nuxt/ui",
  ],
  css: ["~/assets/css/main.css"],
  colorMode: {
    classSuffix: "",
  },
  ui: {
    prose: true,
    theme: {
      colors: [
        "primary",
        "secondary",
        "success",
        "info",
        "warning",
        "error",
        "accent",
      ],
    },
    experimental: {
      componentDetection: ["LocaleSelect"],
    },
  },
  sourcemap: {
    // Enable in dev, disable in prod (unless you have a private uploader)
    server: isDevelopment,
    client: isDevelopment,
  },
  vite: {
    build: {
      minify: isDevelopment ? false : "terser",
      sourcemap: isDevelopment,
    },
    mode: isDevelopment ? "development" : "production",
    server: {
      // disable hot module reload in tests
      hmr: process.env.NODE_ENV === "test" ? false : true,
    },
  },
  i18n: {
    // Disable automatic browser-language detection to prevent the i18n middleware
    // from redirecting unprefixed paths to locale roots reserved for the CMS.
    detectBrowserLanguage: false,
    // All locales use a prefix (/de/map, /fr/map, …) so routing is symmetric.
    // /map and / are handled by the redirectLocale middleware
    // which redirects to /<lang>/map based on the browser Accept-Language.
    strategy: "prefix",
    langDir: "locales",
    locales: [
      {
        code: "de",
        name: "Deutsch",
        file: "de.json",
      },
      {
        code: "fr",
        name: "Français",
        file: "fr.json",
      },
      {
        code: "en",
        name: "English",
        file: "en.json",
      },
      {
        code: "it",
        name: "Italiano",
        file: "it.json",
      },
      {
        code: "rm",
        name: "Rumantsch",
        file: "rm.json",
      },
    ],
    defaultLocale: "de",
  },
  runtimeConfig: {
    geoadminApiBaseUrl: "",
    reportIssueServiceUrl: "",
    livingdocsApiEndpoint: "",
    livingdocsAuthToken: "",
    public: {
      ogcApiEndpoint: "",
      cmsBaseUrl: "",
      iconServiceEndpoint: "",
      drawingServiceEndpoint: "",
      shareServiceUrl: "",
      searchServiceUrl: "",
      thesaurusServiceUrl: "",
      ogcCatalogCollection: "swissgeo-catalog",
      gitCommit: getGitCommit(),
      version: getVersion(),
      buildTime,
      wantedLogLevels: "error,warn",
      printServiceUrl: "",
      maxFileSizeMB: 250,
      drawingAllowedDomains: [],
      testSiteBanner: "",
      reportIssuePortalUrl: "",
      matomo: {
        // Tracking is off when the URL or the site ID is empty
        url: "",
        siteId: "",
      },
      featureFlags: {
        enableCmsSearch: false,
        enableMobileUi: false,
        enableFeatureInfo: true,
        enablePositionPopup: true,
        enableReportIssueForm: false,
        tools: {
          enableMeasure: false,
          enableCompare: false,
          enableDrawing: false,
          enableImportFile: true,
          enableImportLink: false,
          enableImportDrawing: false,
          enablePrint: false,
          enableShare: false,
          enableTimeSlider: false,
        },
      },
    },
  },
  nitro: {
    ignore: ["**/__tests__/**"],
  },
  routeRules: {
    // Nuxt renders error pages through an internal GET /__nuxt_error and
    // copies its headers onto the response. Keep error pages out of caches.
    "/__nuxt_error": { headers: { "cache-control": "no-store" } },
    "/images/**": { headers: { "cache-control": "public, max-age=300" } },
    "/favicon.ico": { headers: { "cache-control": "public, max-age=300" } },
    "/robots.txt": { headers: { "cache-control": "public, max-age=300" } },
  },
  icon: {
    localApiEndpoint: "/api/wpa/v1/icons",
    // Serve icons only from the locally installed collections, never from the
    // public Iconify API (neither from the browser nor proxied by our server).
    fallbackToApi: false,
    serverBundle: {
      collections: ["lucide"],
    },
  },
});
