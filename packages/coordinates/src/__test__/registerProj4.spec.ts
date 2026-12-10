import type proj4 from "proj4";

import { describe, expect, it, vi } from "vitest";

import { LV03, LV95, WEBMERCATOR } from "@/crs";
import Crs from "@/crs/Crs";
import { registerProj4 } from "@/registerProj4";

class TestCrs extends Crs {
  constructor() {
    super({
      proj4Definition: "+proj=test",
      label: "test",
      epsgNumber: 9999,
    });
  }
  roundCoordinateValue(): number {
    return 0;
  }
}

class NoMatrixCrs extends Crs {
  constructor() {
    super({
      proj4Definition: "",
      label: "no-matrix",
      epsgNumber: 9998,
    });
  }
  roundCoordinateValue(): number {
    return 0;
  }
}

function createMockProj4() {
  return {
    defs: vi.fn(),
  } as unknown as typeof proj4;
}

describe("registerProj4", () => {
  it("registers default CRS (WEBMERCATOR, LV95, LV03)", () => {
    const mockProj4 = createMockProj4();
    registerProj4(mockProj4);
    expect(mockProj4.defs).toHaveBeenCalledWith(
      WEBMERCATOR.epsg,
      WEBMERCATOR.proj4Definition,
    );
    expect(mockProj4.defs).toHaveBeenCalledWith(
      LV95.epsg,
      LV95.proj4Definition,
    );
    expect(mockProj4.defs).toHaveBeenCalledWith(
      LV03.epsg,
      LV03.proj4Definition,
    );
  });

  it("registers only CRS with a proj4 definition", () => {
    const mockProj4 = createMockProj4();
    const test = new TestCrs();
    const noMatrix = new NoMatrixCrs();
    registerProj4(mockProj4, [test, noMatrix]);
    expect(mockProj4.defs).toHaveBeenCalledTimes(1);
    expect(mockProj4.defs).toHaveBeenCalledWith(
      test.epsg,
      test.proj4Definition,
    );
  });

  it("registers custom CRS alongside defaults", () => {
    const mockProj4 = createMockProj4();
    const test = new TestCrs();
    registerProj4(mockProj4, [WEBMERCATOR, test]);
    expect(mockProj4.defs).toHaveBeenCalledTimes(2);
  });

  it("skips CRS without a proj4 definition", () => {
    const mockProj4 = createMockProj4();
    const noMatrix = new NoMatrixCrs();
    registerProj4(mockProj4, [noMatrix]);
    expect(mockProj4.defs).not.toHaveBeenCalled();
  });

  it("rethrows errors thrown by proj4.defs()", () => {
    const mockProj4 = createMockProj4();
    const expectedError = new Error("proj4 failure");
    vi.mocked(mockProj4.defs).mockImplementation(() => {
      throw expectedError;
    });
    expect(() => registerProj4(mockProj4, [LV95])).toThrow(expectedError);
  });

  it("wraps falsy errors in an Error object", () => {
    const mockProj4 = createMockProj4();
    vi.mocked(mockProj4.defs).mockImplementation(() => {
      // eslint-disable-next-line @typescript-eslint/only-throw-error
      throw undefined;
    });
    expect(() => registerProj4(mockProj4, [LV95])).toThrow("Unknown error");
  });
});
