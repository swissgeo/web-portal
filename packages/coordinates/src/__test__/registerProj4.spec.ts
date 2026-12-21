import proj4 from "proj4";
import { describe, expect, it, vi } from "vitest";

import { LV03, LV95, WEBMERCATOR, WGS84 } from "@/crs";
import CustomCrs from "@/crs/CustomCrs";
import { registerProj4 } from "@/registerProj4";

class TestCrs extends CustomCrs {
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

function createMockProj4() {
  return {
    defs: vi.fn(),
  } as unknown as typeof proj4;
}

describe("registerProj4", () => {
  it("registers default CRS (LV95, LV03)", () => {
    const mockProj4 = createMockProj4();
    registerProj4(mockProj4);
    expect(mockProj4.defs).toHaveBeenCalledTimes(2);
    expect(mockProj4.defs).toHaveBeenCalledWith(
      LV95.epsg,
      LV95.proj4Definition,
    );
    expect(mockProj4.defs).toHaveBeenCalledWith(
      LV03.epsg,
      LV03.proj4Definition,
    );
  });

  it("registers the given CRS", () => {
    const mockProj4 = createMockProj4();
    const test = new TestCrs();
    registerProj4(mockProj4, [LV95, test]);
    expect(mockProj4.defs).toHaveBeenCalledTimes(2);
    expect(mockProj4.defs).toHaveBeenCalledWith(
      test.epsg,
      test.proj4Definition,
    );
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

  it("transforms EPSG:3857 without registering it, proj4 ships it", () => {
    // Bern, Federal Palace
    const [x, y] = proj4(WGS84.epsg, WEBMERCATOR.epsg, [7.4441, 46.9466]);
    expect(x).toBeCloseTo(828673.42, 2);
    expect(y).toBeCloseTo(5933362.18, 2);
  });
});
