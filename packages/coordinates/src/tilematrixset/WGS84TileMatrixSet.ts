import { round } from "@swissgeo/numbers";

import type { SingleCoordinate } from "@/coordinatesUtils";

import { WGS84 } from "@/crs";
import StandardTileMatrixSet from "@/tilematrixset/StandardTileMatrixSet";
import { PIXEL_LENGTH_IN_M_AT_ZOOM_ZERO_WITH_256PX_TILES } from "@/tilematrixset/TileMatrixSet";

export default class WGS84TileMatrixSet extends StandardTileMatrixSet {
  constructor() {
    super({ crs: WGS84, usesMercatorPyramid: true });
  }

  /**
   * Formula comes from
   * https://wiki.openstreetmap.org/wiki/Slippy_map_tilenames#Resolution_and_Scale
   *
   *          resolution = 156543.03 meters / pixel * cos(latitude) / (2 ^ zoom level)
   */
  getResolutionForZoom(zoom: number, center: SingleCoordinate): number {
    return round(
      Math.abs(
        (PIXEL_LENGTH_IN_M_AT_ZOOM_ZERO_WITH_256PX_TILES *
          Math.cos((center[1] * Math.PI) / 180.0)) /
          Math.pow(2, zoom),
      ),
      2,
    );
  }

  /**
   * Calculating zoom level by reversing the formula from
   * https://wiki.openstreetmap.org/wiki/Slippy_map_tilenames#Resolution_and_Scale :
   *
   *          resolution = 156543.03 * cos(latitude) / (2 ^ zoom level)
   *
   * So that
   *
   *          zoom level = log2( resolution / 156543.03 / cos(latitude) )
   *
   * @param resolution Resolution in meter/pixel
   * @param center As we use an equatorial constant to calculate the zoom level, we need to know
   *   the latitude of the position the resolution must be calculated at, as we need to take into
   *   account the deformation of the WebMercator projection (that is greater the further north we
   *   are)
   */
  getZoomForResolution(resolution: number, center: SingleCoordinate): number {
    return Math.abs(
      Math.log2(
        resolution /
          PIXEL_LENGTH_IN_M_AT_ZOOM_ZERO_WITH_256PX_TILES /
          Math.cos((center[1] * Math.PI) / 180.0),
      ),
    );
  }
}
