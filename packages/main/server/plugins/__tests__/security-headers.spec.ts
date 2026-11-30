import { describe, expect, it, vi } from "vitest";

(globalThis as Record<string, unknown>).defineNitroPlugin = (
  fn: (_app: unknown) => void,
) => fn;

vi.mock("h3", () => ({
  setResponseHeaders: (
    event: { headers: Record<string, unknown> },
    headers: Record<string, string>,
  ) => {
    Object.assign(event.headers, headers);
  },
}));

type RequestHook = (_event: { headers: Record<string, unknown> }) => void;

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

describe("security-headers plugin", () => {
  it("registers a request hook", () => {
    expect(registerRequestHook()).toBeTypeOf("function");
  });

  it("sets the security headers", () => {
    const requestHook = registerRequestHook();
    const event = { headers: {} as Record<string, unknown> };

    requestHook!(event);

    expect(event.headers).toEqual({
      "Strict-Transport-Security": "max-age=31536000",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "Content-Security-Policy": "object-src 'none'; base-uri 'self'",
      "Content-Security-Policy-Report-Only": "script-src 'self'",
    });
  });
});
