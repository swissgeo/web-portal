import { readFileSync } from "fs";
import { resolve } from "path";
import { describe, expect, it, vi } from "vitest";

import { canReadGeoTIFF } from "@/utils/canReadGeoTIFF";

const raster = readFileSync(
  resolve(import.meta.dirname, "../../../../../tests/fixtures/test-raster.tif"),
);

describe("canReadGeoTIFF", () => {
  it("accepts a GeoTIFF", async () => {
    expect(await canReadGeoTIFF({ blob: new Blob([raster]) })).toBe(true);
  });

  it.each([
    ["an empty file", new Blob([])],
    ["a file that is no TIFF", new Blob(["not a TIFF"])],
    ["a TIFF cut off in its header", new Blob([raster.subarray(0, 60)])],
  ])("refuses %s", async (_label, blob) => {
    vi.spyOn(console, "error").mockImplementation(() => {});

    expect(await canReadGeoTIFF({ blob })).toBe(false);
  });
});
