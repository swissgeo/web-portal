import { mockNuxtImport } from "@nuxt/test-utils/runtime";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const setResponseHeader = vi.fn();
const setResponseStatus = vi.fn();
const fetchRaw = vi.fn();

vi.stubGlobal("defineEventHandler", (fn: unknown) => fn);
vi.stubGlobal("$fetch", { raw: fetchRaw });

vi.mock("h3", () => ({ setResponseHeader, setResponseStatus }));

const config = {
  geoadminApiBaseUrl: "https://api.example.test/rest/services",
  reportIssueServiceUrl: "https://report.example.test/feedback",
  livingdocsApiEndpoint: "https://cms-api.example.test",
  public: {
    version: "v1.2.3",
    ogcApiEndpoint: "https://ogc.example.test",
    cmsBaseUrl: "https://cms.example.test",
    iconServiceEndpoint: "https://icons.example.test/sets",
    drawingServiceEndpoint: "https://drawings.example.test",
    shareServiceUrl: "https://state.example.test",
    searchServiceUrl: "https://search.example.test",
    thesaurusServiceUrl: "https://thesauri.example.test",
    printServiceUrl: "https://print.example.test",
  },
};

mockNuxtImport("useRuntimeConfig", () => () => config);

const handler = (await import("../syntheticz.get")).default as unknown as (
  _event: unknown,
) => Promise<{
  service: { name: string; version: string };
  status: string;
  external_systems: Record<string, { status: string }>;
}>;

const event = {};
const systemNames = ["geoadmin_alti", "geoadmin_icons", "geoadmin_search"];

const NOW = Date.UTC(2026, 11, 9, 12, 0, 0);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: NOW });
  setResponseHeader.mockReset();
  setResponseStatus.mockReset();
  fetchRaw.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("GET /api/wpa/v1/portal/syntheticz", () => {
  it("answers UP with 200 when every external system is UP", async () => {
    fetchRaw.mockResolvedValue({ ok: true });

    const body = await handler(event);

    expect(body).toEqual({
      service: { name: "web-portal", version: "v1.2.3" },
      status: "UP",
      external_systems: Object.fromEntries(
        systemNames.map((name) => [name, { status: "UP" }]),
      ),
    });
    expect(setResponseStatus).not.toHaveBeenCalled();
  });

  it("answers DOWN with 500 and names the system that is DOWN", async () => {
    fetchRaw.mockImplementation((url: string) =>
      url.startsWith("https://search.example.test")
        ? Promise.reject(new Error("timeout"))
        : Promise.resolve({ ok: true }),
    );

    const body = await handler(event);

    expect(body.status).toBe("DOWN");
    expect(body.external_systems.geoadmin_search).toEqual({ status: "DOWN" });
    expect(
      Object.entries(body.external_systems)
        .filter(([, { status }]) => status === "DOWN")
        .map(([name]) => name),
    ).toEqual(["geoadmin_search"]);
    expect(setResponseStatus).toHaveBeenCalledWith(event, 500);
  });

  it("answers DOWN when a system answers with a non-2xx status", async () => {
    fetchRaw.mockImplementation((url: string) =>
      Promise.resolve({ ok: !url.startsWith("https://icons.example.test") }),
    );

    const body = await handler(event);

    expect(body.status).toBe("DOWN");
    expect(body.external_systems.geoadmin_icons).toEqual({ status: "DOWN" });
    expect(setResponseStatus).toHaveBeenCalledWith(event, 500);
  });

  it("returns external_systems as an object, not an array", async () => {
    fetchRaw.mockResolvedValue({ ok: true });

    const body = await handler(event);

    expect(Array.isArray(body.external_systems)).toBe(false);
  });

  it("probes every system once, with a timeout and no retry", async () => {
    fetchRaw.mockResolvedValue({ ok: true });

    await handler(event);

    expect(fetchRaw).toHaveBeenCalledTimes(systemNames.length);
    for (const [, options] of fetchRaw.mock.calls) {
      expect(options).toEqual(
        expect.objectContaining({ retry: 0, timeout: 3000 }),
      );
    }
  });

  it("probes the height of a fixed point, past any cache", async () => {
    fetchRaw.mockResolvedValue({ ok: true });

    await handler(event);

    expect(fetchRaw).toHaveBeenCalledWith(
      "https://api.example.test/rest/services/height",
      {
        query: { easting: 2600000, northing: 1200000, cachebuster: NOW },
        ignoreResponseError: true,
        retry: 0,
        timeout: 3000,
      },
    );
  });

  it("probes the icon sets, past any cache", async () => {
    fetchRaw.mockResolvedValue({ ok: true });

    await handler(event);

    expect(fetchRaw).toHaveBeenCalledWith("https://icons.example.test/sets", {
      query: { cachebuster: NOW },
      ignoreResponseError: true,
      retry: 0,
      timeout: 3000,
    });
  });

  it("probes a one-result municipality search, past any cache", async () => {
    fetchRaw.mockResolvedValue({ ok: true });

    await handler(event);

    expect(fetchRaw).toHaveBeenCalledWith("https://search.example.test", {
      query: {
        type: "locations",
        searchText: "Schaffhausen",
        origins: "gg25",
        sr: 2056,
        lang: "de",
        limit: 1,
        cachebuster: NOW,
      },
      ignoreResponseError: true,
      retry: 0,
      timeout: 3000,
    });
  });

  it("sends a new cache buster to every system on every call", async () => {
    fetchRaw.mockResolvedValue({ ok: true });

    await handler(event);
    vi.advanceTimersByTime(60_000);
    await handler(event);

    const cacheBusters = fetchRaw.mock.calls.map(
      ([, options]) => options.query.cachebuster,
    );
    expect(cacheBusters).toEqual([
      ...systemNames.map(() => NOW),
      ...systemNames.map(() => NOW + 60_000),
    ]);
  });

  it("is never cached", async () => {
    fetchRaw.mockResolvedValue({ ok: true });

    await handler(event);

    expect(setResponseHeader).toHaveBeenCalledWith(
      event,
      "Cache-Control",
      "no-store",
    );
  });
});
