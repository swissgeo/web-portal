import { describe, expect, it } from "vitest";

import Crs from "@/crs/Crs";
import {
  LV95_TILE_MATRIX_SET,
  WEBMERCATOR_TILE_MATRIX_SET,
} from "@/tilematrixset";
import StandardTileMatrixSet from "@/tilematrixset/StandardTileMatrixSet";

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

class BoundlessTileMatrixSet extends StandardTileMatrixSet {
  constructor() {
    super({
      crs: new BoundlessCrs(),
      usesMercatorPyramid: false,
    });
  }

  getResolutionForZoom(): number {
    return 0;
  }

  getZoomForResolution(): number {
    return 0;
  }
}

describe("TileMatrixSet", () => {
  const tileMatrixSetWithoutBounds = new BoundlessTileMatrixSet();

  describe("roundZoomLevel", () => {
    it("rounds zoom to 3 decimal places", () => {
      expect(tileMatrixSetWithoutBounds.roundZoomLevel(1.23456)).to.eq(1.235);
      expect(tileMatrixSetWithoutBounds.roundZoomLevel(1.23444)).to.eq(1.234);
    });
  });

  describe("getResolutionSteps", () => {
    it("returns 21 resolution steps for a CRS with bounds", () => {
      const steps = WEBMERCATOR_TILE_MATRIX_SET.getResolutionSteps();
      expect(steps).to.have.length(21);
    });

    it("returns empty array for a CRS without bounds", () => {
      const steps = tileMatrixSetWithoutBounds.getResolutionSteps();
      expect(steps).to.deep.equal([]);
    });

    it("returns decreasing resolutions with increasing zoom", () => {
      const steps = WEBMERCATOR_TILE_MATRIX_SET.getResolutionSteps();
      for (let i = 1; i < steps.length; i++) {
        expect(steps[i].resolution).to.be.lessThan(steps[i - 1].resolution);
      }
    });

    it("uses latitude to calculate resolution", () => {
      const stepsEquator = WEBMERCATOR_TILE_MATRIX_SET.getResolutionSteps(0);
      const stepsHighLat = WEBMERCATOR_TILE_MATRIX_SET.getResolutionSteps(60);
      expect(stepsEquator[0].resolution).to.be.greaterThan(
        stepsHighLat[0].resolution,
      );
    });
  });

  describe("getTileOrigin", () => {
    it("returns bounds topLeft for a CRS with bounds", () => {
      expect(LV95_TILE_MATRIX_SET.getTileOrigin()).to.deep.equal(
        LV95_TILE_MATRIX_SET.crs.bounds.topLeft,
      );
    });

    it("returns [0, 0] for a CRS without bounds", () => {
      expect(tileMatrixSetWithoutBounds.getTileOrigin()).to.deep.equal([0, 0]);
    });
  });

  describe("getMatrixIds", () => {
    it("returns sequential indices matching resolution steps", () => {
      const ids = WEBMERCATOR_TILE_MATRIX_SET.getMatrixIds();
      const steps = WEBMERCATOR_TILE_MATRIX_SET.getResolutionSteps();
      expect(ids).to.have.length(steps.length);
      ids.forEach((id, index) => {
        expect(id).to.eq(index);
      });
    });
  });

  describe("constructor", () => {
    it("sets usesMercatorPyramid", () => {
      expect(LV95_TILE_MATRIX_SET.usesMercatorPyramid).to.eq(false);
      expect(WEBMERCATOR_TILE_MATRIX_SET.usesMercatorPyramid).to.eq(true);
    });

    it("keeps usesMercatorPyramid false when given false", () => {
      expect(tileMatrixSetWithoutBounds.usesMercatorPyramid).to.eq(false);
    });
  });
});
