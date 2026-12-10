import { round } from "@swissgeo/numbers";

import CrsBounds from "@/crs/CrsBounds";
import CustomCrs from "@/crs/CustomCrs";

/**
 * Extent of the eCH-0056 standard. As of 2026-12-10, the current version (4.1.0) has wrong values,
 * these are the values of an upcoming revision.
 *
 * @see https://www.ech.ch/de/ech/ech-0056
 */
export const ECH_0056_BOUNDS = new CrsBounds({
  lowerX: 2420000,
  upperX: 2900000,
  lowerY: 1030000,
  upperY: 1350000,
});

/**
 * somerc: Swiss oblique Mercator projection, on the Bessel ellipsoid.
 * - lat_0, lon_0, k_0, x_0, y_0: from the EPSG:2056 definition [1]
 * - towgs84: from the EPSG transformation from CH1903+ (the datum of LV95) to WGS84 [2]
 *
 * @see [1] https://epsg.org/crs_2056/CH1903-LV95.html
 * @see [2] https://epsg.org/transformation_1676/CH1903-to-WGS-84-1.html
 */
export const LV95_PROJ4_DEFINITION =
  "+proj=somerc +lat_0=46.9524055555556 +lon_0=7.43958333333333 +k_0=1 +x_0=2600000 +y_0=1200000 +ellps=bessel +towgs84=674.374,15.056,405.346,0,0,0,0 +units=m +no_defs +type=crs";

export default class LV95Crs extends CustomCrs {
  declare public readonly bounds: CrsBounds;

  constructor() {
    super({
      epsgNumber: 2056,
      label: "CH1903+ / LV95",
      technicalName: "LV95",
      proj4Definition: LV95_PROJ4_DEFINITION,
      bounds: ECH_0056_BOUNDS,
    });
  }

  roundCoordinateValue(value: number): number {
    return round(value, 2);
  }
}
