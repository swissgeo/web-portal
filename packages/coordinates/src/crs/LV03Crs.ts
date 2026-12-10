import { round } from "@swissgeo/numbers";

import CrsBounds from "@/crs/CrsBounds";
import CustomCrs from "@/crs/CustomCrs";
import { ECH_0056_BOUNDS } from "@/crs/LV95Crs";

/**
 * Extent of the eCH-0056 standard (see LV95Crs), shifted from LV95 to LV03 by the
 * difference of their false easting / northing
 */
const ECH_0056_BOUNDS_LV03 = new CrsBounds({
  lowerX: ECH_0056_BOUNDS.lowerX - 2000000,
  upperX: ECH_0056_BOUNDS.upperX - 2000000,
  lowerY: ECH_0056_BOUNDS.lowerY - 1000000,
  upperY: ECH_0056_BOUNDS.upperY - 1000000,
});

export default class LV03Crs extends CustomCrs {
  declare public readonly bounds: CrsBounds;

  constructor() {
    super({
      epsgNumber: 21781,
      label: "CH1903 / LV03",
      technicalName: "LV03",
      /**
       * somerc: Swiss oblique Mercator projection, on the Bessel ellipsoid.
       * - lat_0, lon_0, k_0, x_0, y_0: from the EPSG:21781 definition [1]
       * - towgs84: from the EPSG transformation from CH1903 (the datum of LV03) to WGS84 [2]
       *
       * @see [1] https://epsg.org/crs_21781/CH1903-LV03.html
       * @see [2] https://epsg.org/transformation_1766/CH1903-to-WGS-84-2.html
       */
      proj4Definition:
        "+proj=somerc +lat_0=46.9524055555556 +lon_0=7.43958333333333 +k_0=1 +x_0=600000 +y_0=200000 +ellps=bessel +towgs84=674.374,15.056,405.346,0,0,0,0 +units=m +no_defs +type=crs",
      bounds: ECH_0056_BOUNDS_LV03,
    });
  }

  roundCoordinateValue(value: number): number {
    return round(value, 2);
  }
}
