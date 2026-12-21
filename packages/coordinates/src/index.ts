/** @module swissgeo/coordinates */

import proj4 from "proj4";

import type { CoordinatesUtils } from "@/coordinatesUtils";
import type { CrsCollection } from "@/crs";
import type { ExtentUtils } from "@/extentUtils";

import { coordinatesUtils } from "@/coordinatesUtils";
import crs from "@/crs";
import { extentUtils } from "@/extentUtils";
import registerProj4 from "@/registerProj4";

export * from "@/crs";
export * from "@/tilematrixset";
export * from "@/registerProj4";
export * from "@/coordinatesUtils";
export * from "@/extentUtils";
export * from "@/militaryGridProjection";
export * from "@/coordinateFromString";

// registering local instance of proj4, needed for some @swissgeo/coordinates functions
registerProj4(proj4);

interface Coordinates extends CrsCollection {
  coordinatesUtils: CoordinatesUtils;
  extentUtils: ExtentUtils;
  registerProj4: typeof registerProj4;
}

const coordinates: Coordinates = {
  ...crs,
  coordinatesUtils,
  extentUtils,
  registerProj4,
};
export default coordinates;
