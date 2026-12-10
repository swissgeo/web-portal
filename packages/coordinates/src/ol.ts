/** @module swissgeo/coordinates/ol */

import type { ViewOptions } from "ol/View";

import TileGrid from "ol/tilegrid/TileGrid";
import WMTSTileGrid from "ol/tilegrid/WMTS";

import { LV95 } from "@/crs";
import { LV95_TILE_MATRIX_SET } from "@/tilematrixset";
import { LV95_RESOLUTIONS } from "@/tilematrixset/SwissTileMatrixSet";

function indexOfMaxResolution(layerMaxResolution: number): number {
  const resolutionSteps = LV95_TILE_MATRIX_SET.getResolutionSteps();
  const matchResolutionStep = resolutionSteps.find(
    (step) => step.resolution === layerMaxResolution,
  );
  if (!matchResolutionStep) {
    return resolutionSteps.length - 1;
  }
  return resolutionSteps.indexOf(matchResolutionStep);
}

export function getLV95WMSTileGrid(): TileGrid {
  return new TileGrid({
    resolutions: LV95_TILE_MATRIX_SET.getResolutionSteps().map(
      (step) => step.resolution,
    ),
    extent: LV95.bounds.flatten,
    origin: LV95_TILE_MATRIX_SET.getTileOrigin(),
    tileSize: 512,
  });
}

/**
 * @param maxResolution Tells the max resolution step the layer can be displayed. Some of our layers
 *   are able to be shown up to 0.1m/px, but others (most) are not available past 0.25m/px. Default
 *   is 0.25m/px
 */
export function getLV95WMTSTileGrid(maxResolution = 0.25): WMTSTileGrid {
  const maxResolutionIndex = indexOfMaxResolution(maxResolution);
  let resolutionSteps = LV95_TILE_MATRIX_SET.getResolutionSteps();
  if (resolutionSteps.length > maxResolutionIndex) {
    resolutionSteps = resolutionSteps.slice(0, maxResolutionIndex + 1);
  }
  return new WMTSTileGrid({
    resolutions: resolutionSteps.map((step) => step.resolution),
    origin: LV95_TILE_MATRIX_SET.getTileOrigin(),
    matrixIds: resolutionSteps.map((_, index) => index.toString()),
    extent: LV95.bounds?.flatten,
  });
}

export function getLV95ViewConfig(): ViewOptions {
  return {
    projection: LV95.epsg,
    center: LV95.bounds.center,
    zoom: LV95_TILE_MATRIX_SET.getDefaultZoom(),
    minResolution: LV95_RESOLUTIONS[LV95_RESOLUTIONS.length - 1],
    resolutions: LV95_RESOLUTIONS,
    extent: LV95.bounds.flatten,
    constrainOnlyCenter: true,
  };
}
