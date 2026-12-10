import { round } from "@swissgeo/numbers";
import proj4 from "proj4";

import type { SingleCoordinate } from "@/coordinatesUtils";

import { WEBMERCATOR, WGS84 } from "@/crs";
import StandardTileMatrixSet from "@/tilematrixset/StandardTileMatrixSet";
import { PIXEL_LENGTH_IN_M_AT_ZOOM_ZERO_WITH_256PX_TILES } from "@/tilematrixset/TileMatrixSet";

export default class WebMercatorTileMatrixSet extends StandardTileMatrixSet {
  constructor() {
    super({ crs: WEBMERCATOR, usesMercatorPyramid: true });
  }

  /**
   * Formula comes from
   * https://wiki.openstreetmap.org/wiki/Slippy_map_tilenames#Resolution_and_Scale
   *
   *          resolution = 156543.03 meters / pixel * cos(latitude) / (2 ^ zoom level)
   */
  getResolutionForZoom(zoom: number, center: SingleCoordinate): number {
    const centerInRad = proj4(this.crs.epsg, WGS84.epsg, center).map(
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
    const centerInRad = proj4(this.crs.epsg, WGS84.epsg, center).map(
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
