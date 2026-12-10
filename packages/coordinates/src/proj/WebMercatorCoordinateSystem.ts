import { round } from "@swissgeo/numbers";
import proj4 from "proj4";

import type { SingleCoordinate } from "@/coordinatesUtils";

import { WGS84 } from "@/proj";
import { PIXEL_LENGTH_IN_M_AT_ZOOM_ZERO_WITH_256PX_TILES } from "@/proj/CoordinateSystem";
import CoordinateSystemBounds from "@/proj/CoordinateSystemBounds";
import {
  ECH_0056_BOUNDS,
  LV95_PROJ4_DEFINITION,
} from "@/proj/LV95CoordinateSystem";
import StandardCoordinateSystem from "@/proj/StandardCoordinateSystem";

export default class WebMercatorCoordinateSystem extends StandardCoordinateSystem {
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
      bounds: new CoordinateSystemBounds({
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
      usesMercatorPyramid: true,
    });
  }

  roundCoordinateValue(value: number): number {
    return round(value, 2);
  }

  /**
   * Formula comes from
   * https://wiki.openstreetmap.org/wiki/Slippy_map_tilenames#Resolution_and_Scale
   *
   *          resolution = 156543.03 meters / pixel * cos(latitude) / (2 ^ zoom level)
   */
  getResolutionForZoom(zoom: number, center: SingleCoordinate): number {
    const centerInRad = proj4(this.epsg, WGS84.epsg, center).map(
      (coordinate) => (coordinate * Math.PI) / 180.0,
    );
    if (typeof centerInRad[1] !== "number") {
      return 0;
    }
    return round(
      Math.abs(
        (PIXEL_LENGTH_IN_M_AT_ZOOM_ZERO_WITH_256PX_TILES *
          Math.cos(centerInRad[1])) /
          Math.pow(2, zoom),
      ),
      2,
    );
  }

  /**
   * Calculating zoom level by reversing formula from
   * https://wiki.openstreetmap.org/wiki/Slippy_map_tilenames#Resolution_and_Scale :
   *
   *          resolution = 156543.03 * cos(latitude) / (2 ^ zoom level)
   *
   * So that
   *
   *          zoom level = log2( resolution / 156543.03 / cos(latitude) )
   *
   * @param resolution Resolution in meter/pixel
   * @param center As the use an equatorial constant to calculate the zoom level, we need to know
   *   the latitude of the position the resolution must be calculated at, as we need to take into
   *   account the deformation of the WebMercator projection (that is greater the further north we
   *   are)
   */
  getZoomForResolution(resolution: number, center: SingleCoordinate): number {
    const centerInRad = proj4(this.epsg, WGS84.epsg, center).map(
      (coordinate) => (coordinate * Math.PI) / 180.0,
    );
    if (typeof centerInRad[1] !== "number") {
      return 0;
    }
    return Math.abs(
      Math.log2(
        resolution /
          PIXEL_LENGTH_IN_M_AT_ZOOM_ZERO_WITH_256PX_TILES /
          Math.cos(centerInRad[1]),
      ),
    );
  }
}
