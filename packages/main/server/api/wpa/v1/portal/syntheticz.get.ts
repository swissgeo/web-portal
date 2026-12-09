import { setResponseHeader, setResponseStatus } from "h3";

type Status = "DOWN" | "UP";

interface SyntheticCheckResponse {
  service: { name: string; version: string };
  status: Status;
  external_systems: Record<string, { status: Status }>;
}

interface ProbeOptions {
  url: string;
  query?: Record<string, number | string>;
  cacheBuster: boolean;
}

type ExternalSystem = (
  config: ReturnType<typeof useRuntimeConfig>,
) => ProbeOptions;

const PROBE_TIMEOUT_MS = 3000;
const CACHE_BUSTER_PARAM = "cachebuster";
const BERN_LV95 = { easting: 2600000, northing: 1200000 };
const MUNICIPALITIES_ORIGIN = "gg25";
const MUNICIPALITY_WITH_UNIQUE_NAME = "Schaffhausen";

const EXTERNAL_SYSTEMS: Record<string, ExternalSystem> = {
  geoadmin_alti: (config) => ({
    url: `${config.geoadminApiBaseUrl}/height`,
    query: BERN_LV95,
    cacheBuster: true,
  }),
  geoadmin_icons: (config) => ({
    url: config.public.iconServiceEndpoint,
    cacheBuster: true,
  }),
  geoadmin_search: (config) => ({
    url: config.public.searchServiceUrl,
    query: {
      type: "locations",
      searchText: MUNICIPALITY_WITH_UNIQUE_NAME,
      origins: MUNICIPALITIES_ORIGIN,
      sr: 2056,
      lang: "de",
      limit: 1,
    },
    cacheBuster: true,
  }),
};

async function probe({
  url,
  query,
  cacheBuster,
}: ProbeOptions): Promise<Status> {
  try {
    // Add a cache buster parameter for services that are proxied
    // through a CDN with caching
    const q = cacheBuster
      ? { ...query, [CACHE_BUSTER_PARAM]: Date.now() }
      : query;

    const response = await $fetch.raw(url, {
      query: q,
      ignoreResponseError: true,
      retry: 0,
      timeout: PROBE_TIMEOUT_MS,
    });
    return response.ok ? "UP" : "DOWN";
  } catch {
    return "DOWN";
  }
}

export default defineEventHandler(
  async (event): Promise<SyntheticCheckResponse> => {
    setResponseHeader(event, "Cache-Control", "no-store");
    const config = useRuntimeConfig();

    const results = await Promise.all(
      Object.entries(EXTERNAL_SYSTEMS).map(async ([name, toProbe]) => {
        const status = await probe(toProbe(config));
        return [name, { status }] as const;
      }),
    );

    const status: Status = results.every(([, r]) => r.status === "UP")
      ? "UP"
      : "DOWN";
    if (status === "DOWN") {
      setResponseStatus(event, 500);
    }

    return {
      service: { name: "web-portal", version: config.public.version },
      status,
      external_systems: Object.fromEntries(results),
    };
  },
);
