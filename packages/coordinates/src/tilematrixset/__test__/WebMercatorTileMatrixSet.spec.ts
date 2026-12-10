import { describe, expect, it } from "vitest";

import { WEBMERCATOR_TILE_MATRIX_SET } from "@/tilematrixset";
import { STANDARD_ZOOM_LEVEL_1_25000_MAP } from "@/tilematrixset/TileMatrixSet";

describe("WebMercatorTileMatrixSet", () => {
  describe("constructor", () => {
    it("uses mercator pyramid", () => {
      expect(WEBMERCATOR_TILE_MATRIX_SET.usesMercatorPyramid).to.eq(true);
    });
  });

  describe("getResolutionForZoom", () => {
    it.each([
      { zoom: 0, expected: 156368.08 },
      { zoom: 8.5, expected: 431.91 },
      { zoom: 18, expected: 0.6 },
    ])(
      "returns correct resolution value for valid zooms at equator (zoom=$zoom)",
      ({ zoom, expected }) => {
        const resolution = WEBMERCATOR_TILE_MATRIX_SET.getResolutionForZoom(
          zoom,
          [0, 0],
        );
        expect(resolution).toBe(expected);
      },
    );

    it.each([
      { zoom: 0, expected: 78184.04 },
      { zoom: 8.5, expected: 215.95 },
      { zoom: 18, expected: 0.3 },
    ])(
      "returns correct resolution value for valid zooms at latitude 60° (zoom=$zoom)",
      ({ zoom, expected }) => {
        const LAT_60_DEG_IN_WEBMERCATOR = 8399737.88981836;
        const resolution = WEBMERCATOR_TILE_MATRIX_SET.getResolutionForZoom(
          zoom,
          [0, LAT_60_DEG_IN_WEBMERCATOR],
        );
        expect(resolution).toBe(expected);
      },
    );
  });

  describe("getZoomForResolution", () => {
    it("returns zoom near 0 for the maximum resolution at equator", () => {
      const zoom = WEBMERCATOR_TILE_MATRIX_SET.getZoomForResolution(
        156368.08,
        [0, 0],
      );
      expect(zoom).to.be.approximately(0, 0.01);
    });

    it("returns a zoom level for a given resolution at equator", () => {
      const zoom = WEBMERCATOR_TILE_MATRIX_SET.getZoomForResolution(
        1000,
        [0, 0],
      );
      expect(zoom).to.be.greaterThan(0);
    });

    it("returns consistent results with getResolutionForZoom", () => {
      const resolution = WEBMERCATOR_TILE_MATRIX_SET.getResolutionForZoom(
        8,
        [0, 0],
      );
      const zoom = WEBMERCATOR_TILE_MATRIX_SET.getZoomForResolution(
        resolution,
        [0, 0],
      );
      expect(zoom).to.be.approximately(8, 0.01);
    });
  });

  describe("get1_25000ZoomLevel", () => {
    it("returns the standard 1:25000 zoom level", () => {
      expect(WEBMERCATOR_TILE_MATRIX_SET.get1_25000ZoomLevel()).to.eq(
        STANDARD_ZOOM_LEVEL_1_25000_MAP,
      );
    });
  });

  describe("getDefaultZoom", () => {
    it("returns the standard default zoom", () => {
      expect(WEBMERCATOR_TILE_MATRIX_SET.getDefaultZoom()).to.eq(
        STANDARD_ZOOM_LEVEL_1_25000_MAP,
      );
    });
  });
});
