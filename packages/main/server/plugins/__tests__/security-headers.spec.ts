import { mockNuxtImport } from "@nuxt/test-utils/runtime";
import { describe, expect, it, vi } from "vitest";

const { matomo } = vi.hoisted(() => ({ matomo: { url: "" } }));

(globalThis as Record<string, unknown>).defineNitroPlugin = (
  fn: (_app: unknown) => void,
) => fn;
mockNuxtImport("useRuntimeConfig", () => () => ({ public: { matomo } }));

vi.mock("h3", () => ({
  getRequestURL: (event: { path: string }) =>
    new URL(event.path, "http://localhost:3000"),
  setResponseHeaders: (
    event: { headers: Record<string, unknown> },
    headers: Record<string, string>,
  ) => {
    Object.assign(event.headers, headers);
  },
}));

type RequestHook = (_event: {
  path: string;
  headers: Record<string, unknown>;
}) => void;

const plugin = (await import("../security-headers")).default as (_app: {
  hooks: { hook: (_name: string, _handler: RequestHook) => void };
}) => void;

const registerRequestHook = () => {
  const hooks: Record<string, RequestHook> = {};
  plugin({
    hooks: {
      hook: (name, handler) => {
        hooks[name] = handler;
      },
    },
  });
  return hooks["request"];
};

const DEFAULT_CSP =
  "object-src 'none'; base-uri 'self'; frame-ancestors 'none'";
const EMBED_CSP = "object-src 'none'; base-uri 'self'";

const headersFor = (path: string) => {
  const event = { path, headers: {} as Record<string, unknown> };
  registerRequestHook()!(event);
  return event.headers;
};

const cspFor = (path: string) => headersFor(path)["Content-Security-Policy"];

describe("security-headers plugin", () => {
  it("registers a request hook", () => {
    expect(registerRequestHook()).toBeTypeOf("function");
  });

  it("sets the security headers", () => {
    expect(headersFor("/fr/map")).toEqual({
      "Strict-Transport-Security": "max-age=31536000",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "Content-Security-Policy": DEFAULT_CSP,
      "Content-Security-Policy-Report-Only": "script-src 'self'",
    });
  });

  it.each`
    url                                  | reportOnlyCsp
    ${""}                                | ${"script-src 'self'"}
    ${"https://analytics.example.test/"} | ${"script-src 'self' https://analytics.example.test"}
  `("allows the Matomo script of '$url'", ({ url, reportOnlyCsp }) => {
    matomo.url = url;

    expect(headersFor("/de")["Content-Security-Policy-Report-Only"]).toBe(
      reportOnlyCsp,
    );

    matomo.url = "";
  });

  describe("frame-ancestors", () => {
    it.each([
      "/",
      "/fr",
      "/fr/map",
      "/fr/print",
      "/api/wpa/v1/elevation/height",
    ])("forbids framing of %s", (path) => {
      expect(cspFor(path)).toBe(DEFAULT_CSP);
    });

    it.each([
      "/embed",
      "/de/embed",
      "/fr/embed?state=abc",
      "/it/embed",
      "/en/embed",
      "/rm/embed?state=abc&zoomOnlyCtrl=true",
      "/fr/embed/",
    ])("lets anyone frame the embed page %s", (path) => {
      expect(cspFor(path)).toBe(EMBED_CSP);
    });

    it("keeps the other headers on the embed page", () => {
      const headers = headersFor("/fr/embed");
      delete headers["Content-Security-Policy"];
      const defaults = headersFor("/fr/map");
      delete defaults["Content-Security-Policy"];
      expect(headers).toEqual(defaults);
    });

    it.each(["/xx/embed", "/fr/embed/preview", "/api/wpa/v1/embed"])(
      "forbids framing of the look-alike %s",
      (path) => {
        expect(cspFor(path)).toBe(DEFAULT_CSP);
      },
    );

    it.each([
      ["/__nuxt_error?url=%2Ffr%2Fmap", DEFAULT_CSP],
      ["/__nuxt_error", DEFAULT_CSP],
      ["/__nuxt_error?url=%2Fembed", EMBED_CSP],
      ["/__nuxt_error?url=%2Ffr%2Fembed%3Fstate%3Dabc", EMBED_CSP],
    ])("applies to the error page served for %s", (path, csp) => {
      expect(cspFor(path)).toBe(csp);
    });
  });
});
