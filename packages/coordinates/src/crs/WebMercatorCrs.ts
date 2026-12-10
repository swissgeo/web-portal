import { round } from "@swissgeo/numbers";
import proj4 from "proj4";

import BuiltinCrs from "@/crs/BuiltinCrs";
import CrsBounds from "@/crs/CrsBounds";
import { ECH_0056_BOUNDS, LV95_PROJ4_DEFINITION } from "@/crs/LV95Crs";

/**
 * WGS 84 / Pseudo-Mercator
 *
 * @see https://epsg.org/crs_3857/WGS-84-Pseudo-Mercator.html
 */
export default class WebMercatorCrs extends BuiltinCrs {
  constructor() {
    super({
      epsgNumber: 3857,
      label: "WebMercator",
      // bounds are coming from https://github.com/geoadmin/lib-gatilegrid/blob/58d6e574b69d32740a24edbc086d97897d4b41dc/gatilegrid/tilegrids.py#L122-L125
      bounds: new CrsBounds({
        lowerX: -20037508.342789244,
        upperX: 20037508.342789244,
        lowerY: -20037508.342789244,
        upperY: 20037508.342789244,
        customCenter: proj4(
          LV95_PROJ4_DEFINITION,
          "EPSG:3857",
          ECH_0056_BOUNDS.center,
        ),
      }),
    });
  }

  roundCoordinateValue(value: number): number {
    return round(value, 2);
  }
}
