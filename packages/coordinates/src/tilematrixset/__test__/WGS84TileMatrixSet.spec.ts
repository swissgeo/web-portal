import { describe, expect, it } from "vitest";

import { WGS84_TILE_MATRIX_SET } from "@/tilematrixset";
import {
  PIXEL_LENGTH_IN_M_AT_ZOOM_ZERO_WITH_256PX_TILES,
  STANDARD_ZOOM_LEVEL_1_25000_MAP,
} from "@/tilematrixset/TileMatrixSet";

describe("WGS84TileMatrixSet", () => {
  describe("constructor", () => {
    it("uses mercator pyramid", () => {
      expect(WGS84_TILE_MATRIX_SET.usesMercatorPyramid).to.eq(true);
    });
  });

  describe("getResolutionForZoom", () => {
    it("returns correct resolution for zoom 0 at equator", () => {
      const resolution = WGS84_TILE_MATRIX_SET.getResolutionForZoom(0, [0, 0]);
      const expected =
        Math.round(
          PIXEL_LENGTH_IN_M_AT_ZOOM_ZERO_WITH_256PX_TILES * Math.cos(0) * 100,
        ) / 100;
      expect(resolution).to.eq(expected);
    });

    it("returns correct resolution for zoom 8", () => {
      const resolution = WGS84_TILE_MATRIX_SET.getResolutionForZoom(8, [0, 0]);
      expect(resolution).to.be.greaterThan(0);
    });

    it("accounts for latitude deformation", () => {
      const resEquator = WGS84_TILE_MATRIX_SET.getResolutionForZoom(5, [0, 0]);
      const resAt60 = WGS84_TILE_MATRIX_SET.getResolutionForZoom(5, [0, 60]);
      expect(resEquator).to.be.greaterThan(resAt60);
    });
  });

  describe("getZoomForResolution", () => {
    it("returns a very small zoom for the max resolution", () => {
      const zoom = WGS84_TILE_MATRIX_SET.getZoomForResolution(
        PIXEL_LENGTH_IN_M_AT_ZOOM_ZERO_WITH_256PX_TILES,
        [0, 0],
      );
      expect(zoom).to.eq(0);
    });

    it("returns a zoom level for a given resolution", () => {
      const zoom = WGS84_TILE_MATRIX_SET.getZoomForResolution(1000, [0, 0]);
      expect(zoom).to.be.greaterThan(0);
    });

    it("accounts for latitude deformation", () => {
      const zoomEquator = WGS84_TILE_MATRIX_SET.getZoomForResolution(
        1000,
        [0, 0],
      );
      const zoomAt60 = WGS84_TILE_MATRIX_SET.getZoomForResolution(
        1000,
        [0, 60],
      );
      expect(zoomEquator).to.be.greaterThan(zoomAt60);
    });
  });

  describe("get1_25000ZoomLevel", () => {
    it("returns the standard 1:25000 zoom level", () => {
      expect(WGS84_TILE_MATRIX_SET.get1_25000ZoomLevel()).to.eq(
        STANDARD_ZOOM_LEVEL_1_25000_MAP,
      );
    });
  });

  describe("getDefaultZoom", () => {
    it("returns the standard default zoom", () => {
      expect(WGS84_TILE_MATRIX_SET.getDefaultZoom()).to.eq(
        STANDARD_ZOOM_LEVEL_1_25000_MAP,
      );
    });
  });
});
