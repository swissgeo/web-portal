import { describe, expect, it } from "vitest";

import { getCrsByEpsg, LV03, LV95, WEBMERCATOR, WGS84 } from "@/crs";

describe("LV95Crs", () => {
  describe("roundCoordinateValue", () => {
    it("rounds to 2 decimal places", () => {
      expect(LV95.roundCoordinateValue(1.23456)).to.eq(1.23);
      expect(LV95.roundCoordinateValue(1.23556)).to.eq(1.24);
    });
  });
});

describe("LV03Crs", () => {
  it("has correct EPSG", () => {
    expect(LV03.epsg).to.eq("EPSG:21781");
  });

  describe("roundCoordinateValue", () => {
    it("rounds to 2 decimal places", () => {
      expect(LV03.roundCoordinateValue(1.23456)).to.eq(1.23);
      expect(LV03.roundCoordinateValue(1.23556)).to.eq(1.24);
    });
  });

  it("has the LV03 bounds (LV95 bounds minus the false origin offsets)", () => {
    expect(LV03.bounds.flatten).to.deep.equal([420000, 30000, 900000, 350000]);
  });
});

describe("WGS84Crs", () => {
  it("has correct EPSG", () => {
    expect(WGS84.epsg).to.eq("EPSG:4326");
  });

  describe("roundCoordinateValue", () => {
    it("rounds to 6 decimal places", () => {
      expect(WGS84.roundCoordinateValue(1.123456789)).to.eq(1.123457);
      expect(WGS84.roundCoordinateValue(1.123456123)).to.eq(1.123456);
    });
  });

  describe("getExtentInOrderXY", () => {
    it("returns extent unchanged when already in X,Y order", () => {
      const extent: [number, number, number, number] = [5.0, 45.0, 10.0, 48.0];
      expect(WGS84.getExtentInOrderXY(extent)).to.deep.equal(extent);
    });

    it("swaps coordinates when in Y,X order", () => {
      const extent: [number, number, number, number] = [45.0, 5.0, 48.0, 10.0];
      const result = WGS84.getExtentInOrderXY(extent);
      expect(result).to.deep.equal([5.0, 45.0, 10.0, 48.0]);
    });
  });
});

describe("WebMercatorCrs", () => {
  it("has correct EPSG", () => {
    expect(WEBMERCATOR.epsg).to.eq("EPSG:3857");
  });

  describe("roundCoordinateValue", () => {
    it("rounds to 2 decimal places", () => {
      expect(WEBMERCATOR.roundCoordinateValue(1.23456)).to.eq(1.23);
      expect(WEBMERCATOR.roundCoordinateValue(1.23556)).to.eq(1.24);
    });
  });
});

describe("getCrsByEpsg", () => {
  it("finds each CRS by its EPSG code", () => {
    expect(getCrsByEpsg("EPSG:2056")).toBe(LV95);
    expect(getCrsByEpsg("EPSG:21781")).toBe(LV03);
    expect(getCrsByEpsg("EPSG:4326")).toBe(WGS84);
    expect(getCrsByEpsg("EPSG:3857")).toBe(WEBMERCATOR);
  });

  it("returns undefined for an unknown or missing code", () => {
    expect(getCrsByEpsg("EPSG:9999")).toBeUndefined();
    expect(getCrsByEpsg(undefined)).toBeUndefined();
  });
});
