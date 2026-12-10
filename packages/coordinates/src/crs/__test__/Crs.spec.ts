import { describe, expect, it } from "vitest";

import { LV95, WEBMERCATOR, WGS84 } from "@/crs";
import Crs from "@/crs/Crs";
import CrsBounds from "@/crs/CrsBounds";

class BoundlessCrs extends Crs {
  constructor() {
    super({
      proj4transformationMatrix: "test",
      label: "test",
      epsgNumber: 1234,
    });
  }

  roundCoordinateValue(): number {
    return 0;
  }
}

describe("Crs", () => {
  const crsWithoutBounds = new BoundlessCrs();
  describe("getBoundsAs", () => {
    it("returns undefined if the bounds are not defined", () => {
      expect(crsWithoutBounds.getBoundsAs(WEBMERCATOR)).toBe(undefined);
    });

    it("transforms LV95 into WebMercator correctly", () => {
      const result = LV95.getBoundsAs(WEBMERCATOR);
      expect(result).to.be.an.instanceOf(CrsBounds);
      // numbers checked with PROJ (cs2cs EPSG:2056 EPSG:3857)
      const acceptableDelta = 0.01;
      expect(result.lowerX).to.approximately(572215.44, acceptableDelta);
      expect(result.lowerY).to.approximately(5684416.96, acceptableDelta);
      expect(result.upperX).to.approximately(1277662.37, acceptableDelta);
      expect(result.upperY).to.approximately(6145307.4, acceptableDelta);
    });

    it("transforms LV95 into WGS84 correctly", () => {
      const result = LV95.getBoundsAs(WGS84);
      expect(result).to.be.an.instanceOf(CrsBounds);
      // numbers checked with PROJ (cs2cs EPSG:2056 EPSG:4326)
      const acceptableDelta = 0.0001;
      expect(result.lowerX).to.approximately(5.1403, acceptableDelta);
      expect(result.lowerY).to.approximately(45.39812, acceptableDelta);
      expect(result.upperX).to.approximately(11.47744, acceptableDelta);
      expect(result.upperY).to.approximately(48.23062, acceptableDelta);
    });
  });

  describe("isInBound", () => {
    it("returns false if no bounds are defined", () => {
      expect(crsWithoutBounds.isInBounds(0, 0)).toBe(false);
      expect(crsWithoutBounds.isInBounds(1, 1)).toBe(false);
    });
    // the remaining tests for this function are handled in the CrsBounds.spec.ts file
  });

  describe("isInBounds with coordinate array", () => {
    it("returns true for a coordinate inside bounds", () => {
      expect(LV95.isInBounds([2660000, 1200000])).toBe(true);
    });

    it("returns false for a coordinate outside bounds", () => {
      expect(LV95.isInBounds([0, 0])).toBe(false);
    });
  });

  describe("getBoundsAs same EPSG", () => {
    it("returns bounds unchanged when target EPSG matches source", () => {
      const result = LV95.getBoundsAs(LV95);
      expect(result).toBe(LV95.bounds);
    });
  });

  describe("getBoundsAs with customCenter", () => {
    it("transforms the customCenter to the target CRS", () => {
      const result = WGS84.getBoundsAs(WEBMERCATOR);
      expect(result).to.be.an.instanceOf(CrsBounds);
      expect(result.customCenter).toBeDefined();
    });
  });

  describe("constructor", () => {
    it("sets properties correctly including technicalName", () => {
      expect(LV95.epsgNumber).to.eq(2056);
      expect(LV95.epsg).to.eq("EPSG:2056");
      expect(LV95.technicalName).to.eq("LV95");
    });
  });
});
