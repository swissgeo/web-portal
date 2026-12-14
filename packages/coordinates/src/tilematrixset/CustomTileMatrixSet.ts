import type { SingleCoordinate } from "@/coordinatesUtils";
import type Crs from "@/crs/Crs";
import type CrsBounds from "@/crs/CrsBounds";
import type { TileMatrixSetProps } from "@/tilematrixset/TileMatrixSet";

import TileMatrixSet from "@/tilematrixset/TileMatrixSet";

export interface CustomTileMatrixSetProps extends TileMatrixSetProps {
  crs: Crs & { bounds: CrsBounds };
}

export default abstract class CustomTileMatrixSet extends TileMatrixSet {
  declare public readonly crs: Crs & { bounds: CrsBounds };

  protected constructor(args: CustomTileMatrixSetProps) {
    super(args);
  }

  /**
   * The origin to use as anchor for tile coordinate calculations. It will return the bound's
   * [lowerX, upperY] as default value (meaning the top-left corner of bounds). If this is not the
   * behavior you want, you have to override this function.
   */
  getTileOrigin(): SingleCoordinate {
    return this.crs.bounds.topLeft;
  }

  /**
   * Transforms a zoom level from this custom coordinate system, back to a zoom level such as
   * described in https://wiki.openstreetmap.org/wiki/Zoom_levels
   *
   * @abstract
   * @param customZoomLevel A zoom level in this custom coordinate system
   * @returns A standard (or OpenStreetMap) zoom level
   */
  abstract transformCustomZoomLevelToStandard(customZoomLevel: number): number;

  /**
   * Transforms a standard (or OpenStreetMap) zoom level into a zoom level in this coordinate
   * system
   *
   * @param standardZoomLevel A standard zoom level
   * @returns A zoom level in this custom coordinate system
   */
  abstract transformStandardZoomLevelToCustom(
    standardZoomLevel: number,
  ): number;
}
