import { LV03, LV95 } from "@/crs";
import CustomTileMatrixSet from "@/tilematrixset/CustomTileMatrixSet";
import StandardTileMatrixSet from "@/tilematrixset/StandardTileMatrixSet";
import SwissTileMatrixSet, {
  LV95_RESOLUTIONS,
  SWISSTOPO_TILEGRID_RESOLUTIONS,
  SWISSTOPO_MIN_ZOOM_LEVEL,
  SWISSTOPO_MAX_ZOOM_LEVEL,
} from "@/tilematrixset/SwissTileMatrixSet";
import TileMatrixSet, {
  STANDARD_ZOOM_LEVEL_1_25000_MAP,
  SWISS_ZOOM_LEVEL_1_25000_MAP,
} from "@/tilematrixset/TileMatrixSet";
import WebMercatorTileMatrixSet from "@/tilematrixset/WebMercatorTileMatrixSet";
import WGS84TileMatrixSet from "@/tilematrixset/WGS84TileMatrixSet";

export const LV95_TILE_MATRIX_SET: SwissTileMatrixSet = new SwissTileMatrixSet(
  LV95,
);
export const LV03_TILE_MATRIX_SET: SwissTileMatrixSet = new SwissTileMatrixSet(
  LV03,
);
export const WGS84_TILE_MATRIX_SET: WGS84TileMatrixSet =
  new WGS84TileMatrixSet();
export const WEBMERCATOR_TILE_MATRIX_SET: WebMercatorTileMatrixSet =
  new WebMercatorTileMatrixSet();

export type * from "@/tilematrixset/types";

/** All tile matrix sets available in this app */
export const allTileMatrixSets: TileMatrixSet[] = [
  LV95_TILE_MATRIX_SET,
  LV03_TILE_MATRIX_SET,
  WGS84_TILE_MATRIX_SET,
  WEBMERCATOR_TILE_MATRIX_SET,
];

/** Returns the tile matrix set defined in the CRS with the given EPSG code */
export function getTileMatrixSetByEpsg(
  epsg: string,
): TileMatrixSet | undefined {
  return allTileMatrixSets.find(
    (tileMatrixSet) => tileMatrixSet.crs.epsg === epsg,
  );
}

interface Constants {
  STANDARD_ZOOM_LEVEL_1_25000_MAP: number;
  SWISS_ZOOM_LEVEL_1_25000_MAP: number;
  LV95_RESOLUTIONS: number[];
  SWISSTOPO_TILEGRID_RESOLUTIONS: number[];
  SWISSTOPO_MIN_ZOOM_LEVEL: number;
  SWISSTOPO_MAX_ZOOM_LEVEL: number;
}

const constants: Constants = {
  STANDARD_ZOOM_LEVEL_1_25000_MAP,
  SWISS_ZOOM_LEVEL_1_25000_MAP,
  LV95_RESOLUTIONS,
  SWISSTOPO_TILEGRID_RESOLUTIONS,
  SWISSTOPO_MIN_ZOOM_LEVEL,
  SWISSTOPO_MAX_ZOOM_LEVEL,
};

export {
  constants,
  TileMatrixSet,
  CustomTileMatrixSet,
  StandardTileMatrixSet,
  SwissTileMatrixSet,
};
