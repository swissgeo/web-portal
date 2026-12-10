import { round } from "@swissgeo/numbers";
import { earthRadius } from "@turf/turf";

import type { SingleCoordinate } from "@/coordinatesUtils";
import type Crs from "@/crs/Crs";
import type { ResolutionStep } from "@/tilematrixset/types";

/**
 * These are the zoom levels, for each projection, which give us a 1:25'000 ratio map.
 *
 * These variables are declared here, as the config.js import the LV95 tile matrix set, and it
 * could lead to initialization errors (even when initializing the constants before importing the
 * class). Thus we declare them here, at the root class of the tile matrix sets.
 */
export const STANDARD_ZOOM_LEVEL_1_25000_MAP: number = 15.5;
export const SWISS_ZOOM_LEVEL_1_25000_MAP: number = 8;

/**
 * Resolution (pixel/meter) found at zoom level 0 while looking at the equator. This constant is
 * used to calculate the resolution taking latitude into account. With Mercator projection, the
 * deformation increases when latitude increases.
 *
 * Length of the Earth around its equator (in meters) / 256 pixels
 *
 * @see https://wiki.openstreetmap.org/wiki/Slippy_map_tilenames#Resolution_and_Scale
 * @see https://wiki.openstreetmap.org/wiki/Zoom_levels
 */
export const PIXEL_LENGTH_IN_M_AT_ZOOM_ZERO_WITH_256PX_TILES: number =
  (2 * Math.PI * earthRadius) / 256;

export interface TileMatrixSetProps {
  /** The CRS in which this tile matrix set is defined */
  crs: Crs;
  /**
   * A boolean variable indicating whether the Mercator projection pyramid is used.
   *
   * The Mercator projection pyramid is a specific spatial reference system commonly used in
   * mapping and geographic information systems (GIS) applications.
   *
   * If set to `true`, it signifies that the system or dataset is leveraging this projection
   * methodology.
   *
   * If set to `false`, it indicates that the dataset uses an alternative projection or tiling
   * scheme.
   */
  usesMercatorPyramid: boolean;
}

/**
 * Zoom levels and resolutions used to show a map in a given CRS.
 *
 * These tile matrix sets will be used to drive the mapping framework, helping it grasp which zoom
 * level or resolution to show, how to handle a projection change, etc...
 *
 * @abstract
 */
export default abstract class TileMatrixSet {
  /** The CRS in which this tile matrix set is defined */
  public readonly crs: Crs;
  /**
   * A boolean variable indicating whether the Mercator projection pyramid is used.
   *
   * The Mercator projection pyramid is a specific spatial reference system commonly used in
   * mapping and geographic information systems (GIS) applications.
   *
   * If set to `true`, it signifies that the system or dataset is leveraging this projection
   * methodology.
   *
   * If set to `false`, it indicates that the dataset uses an alternative projection or tiling
   * scheme.
   */
  public readonly usesMercatorPyramid: boolean;

  constructor(args: TileMatrixSetProps) {
    const { crs, usesMercatorPyramid = false } = args;
    this.crs = crs;
    this.usesMercatorPyramid = usesMercatorPyramid;
  }

  /**
   * @abstract
   * @returns The Index in the resolution list where the 1:25000 zoom level is
   */
  abstract get1_25000ZoomLevel(): number;

  /**
   * @abstract
   * @returns The default zoom to use when starting the map with this tile matrix set (if none are
   *   set so far)
   */
  abstract getDefaultZoom(): number;

  /**
   * Rounds a zoom level.
   *
   * You can, by overwriting this function, add custom zoom level roundings or similar function in
   * your custom tile matrix sets.
   *
   * @param zoom A zoom level in this tile matrix set
   * @returns The given zoom level after rounding
   */
  roundZoomLevel(zoom: number): number {
    return round(zoom, 3);
  }

  /**
   * Returns the corresponding resolution to the given zoom level and center (some tile
   * matrix sets must take some deformation into account the further north we are, and will require to
   * receive the coordinate of the center of the view)
   *
   * @abstract
   * @param zoom A zoom level
   * @param center The current center of view, expressed in the CRS of this tile matrix set
   * @returns The resolution at the given zoom level, in the context of this tile matrix set
   */
  abstract getResolutionForZoom(
    zoom: number,
    center?: SingleCoordinate,
  ): number;

  /**
   * Returns the zoom level to match the given resolution and center (some tile matrix sets must
   * take some deformation into account the further north we are, and will require to receive the
   * coordinate of the center of the view)
   *
   * @abstract
   * @param resolution The resolution of the map, expressed in meter per pixel
   * @param center The current center of view, expressed in the CRS of this tile matrix set
   * @returns The corresponding zoom level, in the context of this tile matrix set
   */
  abstract getZoomForResolution(
    resolution: number,
    center?: SingleCoordinate,
  ): number;

  /**
   * A (descending) list of all the available resolution steps for this tile matrix set. If this
   * is not the behavior you want, you have to override this function.
   */
  getResolutionSteps(latitude?: number): ResolutionStep[] {
    if (!this.crs.bounds) {
      return [];
    }
    const zoom0PixelSizeInMeters =
      PIXEL_LENGTH_IN_M_AT_ZOOM_ZERO_WITH_256PX_TILES;
    const resolutions: ResolutionStep[] = [];
    const latInRad = ((latitude ?? 0) * Math.PI) / 180.0;
    for (let z = 0; z < 21; ++z) {
      resolutions.push({
        resolution:
          (zoom0PixelSizeInMeters * Math.cos(latInRad)) / Math.pow(2, z),
        zoom: z,
      });
    }
    return resolutions;
  }

  /**
   * The origin to use as anchor for tile coordinate calculations. It will return the bound's
   * [lowerX, upperY] as default value (meaning the top-left corner of bounds). If this is not the
   * behavior you want, you have to override this function.
   *
   * If no bounds are defined, it will return [0, 0]
   */
  getTileOrigin(): SingleCoordinate {
    return this.crs.bounds?.topLeft ?? [0, 0];
  }

  /**
   * List of matrix identifiers for this tile matrix set. If this is not the behavior you want,
   * you have to override this function.
   */
  getMatrixIds(): number[] {
    const matrixIds = [];
    for (let z = 0; z < this.getResolutionSteps().length; ++z) {
      matrixIds[z] = z;
    }
    return matrixIds;
  }
}
