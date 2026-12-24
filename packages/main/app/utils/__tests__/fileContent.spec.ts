import { strToU8, zipSync } from "fflate";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { findFileContentProblem } from "../fileContent";

const { canReadGeoTIFF } = vi.hoisted(() => ({ canReadGeoTIFF: vi.fn() }));
vi.mock("@swissgeo/map", () => ({
  canReadGeoTIFF,
  KMZ_MAX_DECOMPRESSED_SIZE_MB: 1,
  MAX_KMZ_ENTRIES: 2,
}));

const KML = '<kml xmlns="http://www.opengis.net/kml/2.2"><Document/></kml>';
const BROKEN_XML = "<kml><Document> this is & broken";

const zip = (files: Record<string, string>) =>
  zipSync(
    Object.fromEntries(
      Object.entries(files).map(([name, text]) => [name, strToU8(text)]),
    ),
  );

describe("findFileContentProblem", () => {
  it.each([
    ["kml", KML],
    ["gpx", '<gpx xmlns="http://www.topografix.com/GPX/1/1"/>'],
    ["geojson", '{"type":"FeatureCollection","features":[]}'],
    ["kmz", zip({ "icons/a.png": "png", "doc.KML": KML })],
  ] as const)("accepts a readable %s", async (type, data) => {
    expect(await findFileContentProblem(type, data)).toBeUndefined();
  });

  it.each([
    ["broken kml", "kml", BROKEN_XML],
    ["kml holding a gpx", "kml", "<gpx/>"],
    ["broken gpx", "gpx", "<gpx><trk> this is & broken"],
    ["gpx holding html", "gpx", "<html><body/></html>"],
    ["broken geojson", "geojson", "{"],
    ["kmz without a kml", "kmz", zip({ "readme.txt": "hello" })],
    ["kmz with a broken kml", "kmz", zip({ "doc.kml": BROKEN_XML })],
    ["kmz that is no archive", "kmz", strToU8("not a zip archive")],
    ["kmz given as text", "kmz", KML],
    ["kml given as bytes", "kml", strToU8(KML)],
  ] as const)("reports a %s as invalid", async (_label, type, data) => {
    expect(await findFileContentProblem(type, data)).toBe("invalid");
  });

  it("reports an uncompressed entry that declares a size of 0 as too large", async () => {
    const data = zipSync(
      { "doc.kml": new Uint8Array(2 * 1024 * 1024) },
      { level: 0 },
    );
    // The declared size in the central directory of the archive
    const view = new DataView(data.buffer);
    view.setUint32(view.getUint32(data.length - 6, true) + 24, 0, true);
    expect(await findFileContentProblem("kmz", data)).toBe("tooLarge");
  });

  it("reports a kmz with too many files", async () => {
    const data = zip({ "doc.kml": KML, "a.png": "png", "b.png": "png" });
    expect(await findFileContentProblem("kmz", data)).toBe("tooManyFiles");
  });

  it("does not check a dataset, which is no file", async () => {
    expect(await findFileContentProblem("dataset", "any")).toBeUndefined();
  });

  describe("cog", () => {
    const file = new File(["tiff"], "raster.tif");
    const url = "https://example.com/raster.tif";

    beforeEach(() => {
      canReadGeoTIFF.mockReset();
    });

    it.each([
      ["file", file, { blob: file }],
      ["URL", url, { url }],
    ])(
      "asks the map whether it can open a %s",
      async (_label, data, source) => {
        canReadGeoTIFF.mockResolvedValueOnce(true);
        expect(await findFileContentProblem("cog", data)).toBeUndefined();

        canReadGeoTIFF.mockResolvedValueOnce(false);
        expect(await findFileContentProblem("cog", data)).toBe("invalid");

        expect(canReadGeoTIFF).toHaveBeenCalledWith(source);
      },
    );

    it("reports bytes as invalid", async () => {
      expect(await findFileContentProblem("cog", strToU8("II"))).toBe(
        "invalid",
      );
      expect(canReadGeoTIFF).not.toHaveBeenCalled();
    });
  });
});
