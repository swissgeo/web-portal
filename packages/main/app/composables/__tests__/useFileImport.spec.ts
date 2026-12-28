import { useLayerStore } from "@swissgeo/layers";
import { strToU8, zipSync } from "fflate";
import { createPinia, setActivePinia } from "pinia";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useFileImport } from "../useFileImport";

vi.mock("vue-i18n", () => ({
  useI18n: () => ({
    t: (key: string, params?: Record<string, unknown>) => {
      if (key === "toolbox.import.errorMessages.fileTooLarge") {
        return `File too large: ${String(params?.fileName)} (max ${String(params?.maxSize)}MB)`;
      }
      if (key === "toolbox.import.errorMessages.tooManyFiles") {
        return `Too many files: ${String(params?.fileName)} (max ${String(params?.max)})`;
      }
      if (key === "toolbox.import.errorMessages.invalidFile") {
        return `Invalid file: ${String(params?.fileName)}`;
      }
      if (key === "toolbox.import.errorMessages.unsupportedFileType") {
        return `Unsupported file type: ${String(params?.fileName)}`;
      }
      if (key === "toolbox.import.errorMessages.unsupportedUrlType") {
        return `Unsupported file type. URL must end with ${String(params?.types)}`;
      }
      if (key === "toolbox.import.errorMessages.urlNotReachable") {
        return `Not reachable or no CORS: ${String(params?.host)}`;
      }
      if (key === "toolbox.import.errorMessages.fetchFailed") {
        return `Failed to fetch file from URL (HTTP ${String(params?.status)})`;
      }
      return key;
    },
  }),
}));

const { canReadGeoTIFF } = vi.hoisted(() => ({ canReadGeoTIFF: vi.fn() }));
vi.mock("@swissgeo/map", () => ({
  canReadGeoTIFF,
  KMZ_MAX_DECOMPRESSED_SIZE_MB: 250,
  MAX_KMZ_ENTRIES: 2,
}));

beforeEach(() => {
  canReadGeoTIFF.mockReset().mockResolvedValue(true);
});

const makeFile = (name: string, content = "<data/>") =>
  new File([content], name);

const makeKmz = (kml = "<kml/>") =>
  Uint8Array.from(zipSync({ "doc.kml": strToU8(kml) }));

describe("useFileImport", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.spyOn(globalThis.crypto, "randomUUID").mockReturnValue(
      "00000000-0000-4000-8000-000000000000",
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  const geoJson = '{"type":"FeatureCollection","features":[]}';
  // Obsolete per RFC 7946, but a lot of our internal GeoJSON still carries it.
  const geoJsonWithCrs = JSON.stringify({
    type: "FeatureCollection",
    crs: { type: "name", properties: { name: "EPSG:2056" } },
    features: [
      {
        type: "Feature",
        properties: {},
        geometry: { type: "Point", coordinates: [2600000, 1200000] },
      },
    ],
  });

  it.each([
    ["drawing.kml", "kml", "<kml/>"],
    ["drawing.gpx", "gpx", "<gpx/>"],
    ["drawing.geojson", "geojson", geoJson],
    ["drawing.json", "geojson", geoJson],
    ["lufttemperatur.geojson", "geojson", geoJsonWithCrs],
    // extension detection is case-insensitive
    ["DRAWING.KML", "kml", "<kml/>"],
  ])(
    "imports %s as a %s layer with the file contents",
    async (name, type, content) => {
      const { importFile } = useFileImport();
      const store = useLayerStore();

      await importFile(makeFile(name, content));

      expect(store.layers).toHaveLength(1);
      const layer = store.layers[0]!;
      expect(layer.type).toBe(type);
      expect(layer.humanId).toBe(name);
      expect(layer.info?.displayName).toBe(name);
      expect(layer.data).toBe(content);
      expect(layer.uuid).toBe("00000000-0000-4000-8000-000000000000");
    },
  );

  it("imports KMZ files as binary data", async () => {
    const bytes = makeKmz();
    const file = new File([bytes], "drawing.kmz", {
      type: "application/vnd.google-earth.kmz",
    });

    await useFileImport().importFile(file);

    expect(useLayerStore().layers).toEqual([
      expect.objectContaining({
        data: bytes,
        humanId: "drawing.kmz",
        type: "kmz",
        uuid: "00000000-0000-4000-8000-000000000000",
      }),
    ]);
  });

  it("throws on an unsupported file type and adds no layer", async () => {
    const { importFile } = useFileImport();
    const store = useLayerStore();

    await expect(importFile(makeFile("notes.txt"))).rejects.toThrow(
      "Unsupported file type: notes.txt",
    );
    expect(store.layers).toHaveLength(0);
  });

  it.each([
    ["unparseable JSON", "{ not valid json"],
    ["JSON that is not GeoJSON", '{"title":"un JSON standard"}'],
    ["a FeatureCollection without features", '{"type":"FeatureCollection"}'],
    [
      "a FeatureCollection holding non-features",
      '{"type":"FeatureCollection","features":[{"type":"Point"}]}',
    ],
    [
      "a feature with an unsupported geometry",
      '{"type":"FeatureCollection","features":[{"type":"Feature","properties":{},"geometry":{"type":"Banana","coordinates":[1,2]}}]}',
    ],
  ])("throws on %s and adds no layer", async (_label, content) => {
    const { importFile } = useFileImport();
    const store = useLayerStore();

    await expect(
      importFile(makeFile("broken.geojson", content)),
    ).rejects.toThrow("Invalid file: broken.geojson");
    expect(store.layers).toHaveLength(0);
  });

  it.each([
    ["broken.kml", "<kml><Document> this is & broken"],
    ["empty.kml", ""],
    ["track.kml", "<gpx/>"],
    ["broken.gpx", "<gpx><trk> this is & broken"],
    ["empty.gpx", ""],
    ["drawing.gpx", "<kml/>"],
    ["broken.kmz", "not a zip archive"],
    ["empty.kmz", ""],
  ])("throws on the unreadable %s and adds no layer", async (name, content) => {
    await expect(
      useFileImport().importFile(makeFile(name, content)),
    ).rejects.toThrow(`Invalid file: ${name}`);
    expect(useLayerStore().layers).toHaveLength(0);
  });

  it("throws on a KMZ the map refuses for its decompressed size", async () => {
    const bytes = makeKmz();
    // The decompressed size in the central directory of the archive
    const centralDirectory = new DataView(bytes.buffer).getUint32(
      bytes.length - 6,
      true,
    );
    new DataView(bytes.buffer).setUint32(
      centralDirectory + 24,
      251 * 1024 * 1024,
      true,
    );

    await expect(
      useFileImport().importFile(new File([bytes], "huge.kmz")),
    ).rejects.toThrow("File too large: huge.kmz (max 250MB)");
    expect(useLayerStore().layers).toHaveLength(0);
  });

  it("throws on a KMZ with too many files", async () => {
    const bytes = zipSync({
      "doc.kml": strToU8("<kml/>"),
      "a.png": strToU8("png"),
      "b.png": strToU8("png"),
    });

    await expect(
      useFileImport().importFile(new File([bytes], "many.kmz")),
    ).rejects.toThrow("Too many files: many.kmz (max 2)");
    expect(useLayerStore().layers).toHaveLength(0);
  });

  it("accepts files above the size the panel warns about", async () => {
    const file = makeFile("big.kml", "<kml/>");
    Object.defineProperty(file, "size", { value: 501 * 1024 * 1024 });

    await useFileImport().importFile(file);

    expect(useLayerStore().layers).toHaveLength(1);
  });

  it("imports .tif files as COG with File object", async () => {
    const file = makeFile("satellite.tif", "fake-tif-data");
    const { importFile } = useFileImport();
    const store = useLayerStore();

    await importFile(file);

    expect(store.layers).toHaveLength(1);
    expect(store.layers[0]!.type).toBe("cog");
    expect(store.layers[0]!.data).toBeInstanceOf(File);
  });

  it("throws on a TIFF the map cannot open and adds no layer", async () => {
    canReadGeoTIFF.mockResolvedValue(false);

    await expect(
      useFileImport().importFile(makeFile("broken.tif")),
    ).rejects.toThrow("Invalid file: broken.tif");
    expect(useLayerStore().layers).toHaveLength(0);
  });

  it("imports .tiff files as COG", async () => {
    const file = makeFile("satellite.tiff", "fake-tif-data");
    const { importFile } = useFileImport();
    const store = useLayerStore();

    await importFile(file);

    expect(store.layers).toHaveLength(1);
    expect(store.layers[0]!.type).toBe("cog");
  });
});

describe("useFileImport - importFileUrl", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    setActivePinia(createPinia());
    vi.spyOn(globalThis.crypto, "randomUUID").mockReturnValue(
      "00000000-0000-4000-8000-000000000000",
    );
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("imports a KML file from URL", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      text: () => Promise.resolve("<kml/>"),
    });

    const { importFileUrl } = useFileImport();
    const store = useLayerStore();

    await importFileUrl("https://example.com/data.kml");

    expect(store.layers).toHaveLength(1);
    expect(store.layers[0]!.type).toBe("kml");
    expect(store.layers[0]!.data).toBe("<kml/>");
    expect(store.layers[0]!.info?.displayName).toBe("data.kml");
  });

  it("imports a GPX file from URL", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      text: () => Promise.resolve("<gpx/>"),
    });

    const { importFileUrl } = useFileImport();
    const store = useLayerStore();

    await importFileUrl("https://example.com/track.gpx");

    expect(store.layers).toHaveLength(1);
    expect(store.layers[0]!.type).toBe("gpx");
    expect(store.layers[0]!.data).toBe("<gpx/>");
  });

  it("imports a GeoJSON file from URL", async () => {
    const geoJson = '{"type":"FeatureCollection","features":[]}';
    fetchMock.mockResolvedValue({
      ok: true,
      text: () => Promise.resolve(geoJson),
    });

    const { importFileUrl } = useFileImport();
    const store = useLayerStore();

    await importFileUrl("https://example.com/data.geojson");

    expect(store.layers).toHaveLength(1);
    expect(store.layers[0]!.type).toBe("geojson");
    expect(store.layers[0]!.data).toBe(geoJson);
  });

  it("imports a KMZ file from URL as Uint8Array", async () => {
    const bytes = makeKmz();
    fetchMock.mockResolvedValue({
      ok: true,
      arrayBuffer: () => Promise.resolve(bytes.buffer),
    });

    const { importFileUrl } = useFileImport();
    const store = useLayerStore();

    await importFileUrl("https://example.com/data.kmz");

    expect(store.layers).toHaveLength(1);
    expect(store.layers[0]!.type).toBe("kmz");
    expect(store.layers[0]!.data).toBeInstanceOf(Uint8Array);
  });

  it("stores URL as sourceUrl for COG (.tif) without downloading it", async () => {
    const { importFileUrl } = useFileImport();
    const store = useLayerStore();

    await importFileUrl("https://example.com/satellite.tif");

    expect(fetchMock).toHaveBeenCalledWith(
      "https://example.com/satellite.tif",
      { method: "HEAD" },
    );
    expect(store.layers).toHaveLength(1);
    expect(store.layers[0]!.type).toBe("cog");
    expect(store.layers[0]!.sourceUrl).toBe(
      "https://example.com/satellite.tif",
    );
    expect(store.layers[0]!.data).toBeUndefined();
  });

  it("stores URL directly for COG (.tiff)", async () => {
    const { importFileUrl } = useFileImport();
    const store = useLayerStore();

    await importFileUrl("https://example.com/satellite.tiff");

    expect(store.layers).toHaveLength(1);
    expect(store.layers[0]!.type).toBe("cog");
  });

  it("throws on a COG URL the map cannot open and adds no layer", async () => {
    fetchMock.mockResolvedValue({ ok: true, status: 200 });
    canReadGeoTIFF.mockResolvedValue(false);

    await expect(
      useFileImport().importFileUrl("https://example.com/broken.tif"),
    ).rejects.toThrow("Invalid file: broken.tif");
    expect(useLayerStore().layers).toHaveLength(0);
  });

  it("tells the HTTP error of a COG URL and adds no layer", async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 404 });
    canReadGeoTIFF.mockResolvedValue(false);

    await expect(
      useFileImport().importFileUrl("https://example.com/missing.tif"),
    ).rejects.toThrow("Failed to fetch file from URL (HTTP 404)");
    expect(useLayerStore().layers).toHaveLength(0);
  });

  it("imports a COG from a server that refuses HEAD requests", async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 403 });

    await useFileImport().importFileUrl("https://example.com/satellite.tif");

    expect(useLayerStore().layers).toEqual([
      expect.objectContaining({
        type: "cog",
        sourceUrl: "https://example.com/satellite.tif",
      }),
    ]);
  });

  it("throws for URL with no recognized extension", async () => {
    const { importFileUrl } = useFileImport();
    const store = useLayerStore();

    await expect(importFileUrl("https://example.com/data.bin")).rejects.toThrow(
      "Unsupported file type",
    );

    expect(store.layers).toHaveLength(0);
  });

  it("throws for invalid URL", async () => {
    const { importFileUrl } = useFileImport();
    const store = useLayerStore();

    await expect(importFileUrl("not-a-url")).rejects.toThrow(
      "Unsupported file type",
    );
    expect(store.layers).toHaveLength(0);
  });

  // The browser rejects a response without CORS headers like a network error
  it("explains a URL the browser may not load", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));

    await expect(
      useFileImport().importFileUrl("https://no-cors.example.com/data.kml"),
    ).rejects.toThrow("Not reachable or no CORS: no-cors.example.com");
    expect(useLayerStore().layers).toHaveLength(0);
  });

  it("explains a COG URL the browser may not load", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));

    await expect(
      useFileImport().importFileUrl("https://no-cors.example.com/image.tif"),
    ).rejects.toThrow("Not reachable or no CORS: no-cors.example.com");
    expect(canReadGeoTIFF).not.toHaveBeenCalled();
    expect(useLayerStore().layers).toHaveLength(0);
  });

  it("throws on HTTP error response", async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 404 });

    const { importFileUrl } = useFileImport();
    const store = useLayerStore();

    await expect(importFileUrl("https://example.com/data.kml")).rejects.toThrow(
      "Failed to fetch file from URL (HTTP 404)",
    );
    expect(store.layers).toHaveLength(0);
  });

  it("throws on invalid GeoJSON content from URL", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      text: () => Promise.resolve("not valid geojson"),
    });

    const { importFileUrl } = useFileImport();
    const store = useLayerStore();

    await expect(
      importFileUrl("https://example.com/data.geojson"),
    ).rejects.toThrow("Invalid file: data.geojson");
    expect(store.layers).toHaveLength(0);
  });

  it("handles .json extension as GeoJSON", async () => {
    const geoJson = '{"type":"FeatureCollection","features":[]}';
    fetchMock.mockResolvedValue({
      ok: true,
      text: () => Promise.resolve(geoJson),
    });

    const { importFileUrl } = useFileImport();
    const store = useLayerStore();

    await importFileUrl("https://example.com/data.json");

    expect(store.layers).toHaveLength(1);
    expect(store.layers[0]!.type).toBe("geojson");
  });

  it("extracts display name from URL path", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      text: () => Promise.resolve("<kml/>"),
    });

    const { importFileUrl } = useFileImport();
    const store = useLayerStore();

    await importFileUrl("https://example.com/path/to/my-map.kml");

    expect(store.layers[0]!.info?.displayName).toBe("my-map.kml");
  });

  it("names the layer after the file, without the query", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      text: () => Promise.resolve("<kml/>"),
    });

    await useFileImport().importFileUrl(
      "https://example.com/my%20map.kml?token=abc",
    );

    expect(useLayerStore().layers[0]!.info?.displayName).toBe("my map.kml");
  });
});
