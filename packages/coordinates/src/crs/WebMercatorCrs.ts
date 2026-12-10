import { round } from "@swissgeo/numbers";
import proj4 from "proj4";

import Crs from "@/crs/Crs";
import CrsBounds from "@/crs/CrsBounds";
import { ECH_0056_BOUNDS, LV95_PROJ4_DEFINITION } from "@/crs/LV95Crs";

export default class WebMercatorCrs extends Crs {
  constructor() {
    super({
      epsgNumber: 3857,
      label: "WebMercator",
      /**
       * merc: Mercator projection on a sphere with the WGS84 semi-major axis (a, b), without datum
       * shift (nadgrids=@null), as defined by EPSG:3857 ("Popular Visualisation Pseudo Mercator")
       * - lon_0, x_0, y_0: from the EPSG:3857 definition
       *
       * @see https://epsg.org/crs_3857/WGS-84-Pseudo-Mercator.html
       */
      proj4transformationMatrix:
        "+proj=merc +a=6378137 +b=6378137 +lat_ts=0 +lon_0=0 +x_0=0 +y_0=0 +k=1 +units=m +nadgrids=@null +wktext +no_defs +type=proj",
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
