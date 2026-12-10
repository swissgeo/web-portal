import { round } from "@swissgeo/numbers";
import proj4 from "proj4";

import Crs from "@/crs/Crs";
import CrsBounds from "@/crs/CrsBounds";
import { ECH_0056_BOUNDS, LV95_PROJ4_DEFINITION } from "@/crs/LV95Crs";

export default class WGS84Crs extends Crs {
  constructor() {
    super({
      epsgNumber: 4326,
      label: "WGS 84 (lat/lon)",
      /**
       * longlat: geographic coordinates on the WGS84 datum, as defined by EPSG:4326
       *
       * @see https://epsg.org/crs_4326/WGS-84.html
       */
      proj4transformationMatrix:
        "+proj=longlat +datum=WGS84 +no_defs +type=proj",
      bounds: new CrsBounds({
        lowerX: -180.0,
        upperX: 180.0,
        lowerY: -90.0,
        upperY: 90.0,
        customCenter: proj4(
          LV95_PROJ4_DEFINITION,
          "EPSG:4326",
          ECH_0056_BOUNDS.center,
        ),
      }),
    });
  }

  roundCoordinateValue(value: number): number {
    // a precision of 6 digits means we can track position with 0.111m accuracy
    // see http://wiki.gis.com/wiki/index.php/Decimal_degrees
    return round(value, 6);
  }

  /**
   * Ensures an extent is in X,Y order (longitude, latitude). If coordinates are in Y,X order
   * (latitude, longitude), swaps them. WGS84 traditionally uses latitude-first (Y,X) axis order
   * [minY, minX, maxY, maxX] Some WGS84 implementations may use X,Y order therefore we need to
   * check and swap if needed.
   *
   * TODO: This method works for the common coordinates in and around switzerland but will not
   * work for the whole world. Therefore a better solution should be implemented if we want to
   * support coordinates and extents of the whole world.
   *
   * @param extent - Input extent [minX, minY, maxX, maxY] or [minY, minX, maxY, maxX]
   * @returns Extent guaranteed to be in [minX, minY, maxX, maxY] order
   * @link Problem description https://docs.geotools.org/latest/userguide/library/referencing/order.html
   */
  getExtentInOrderXY(
    extent: [number, number, number, number],
  ): [number, number, number, number] {
    if (extent[0] > extent[1]) {
      return [extent[1], extent[0], extent[3], extent[2]];
    }
    return extent;
  }
}
