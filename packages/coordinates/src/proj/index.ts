import CoordinateSystemBounds from "@/proj/CoordinateSystemBounds";
import CustomTileMatrixSet from "@/proj/CustomTileMatrixSet";
import LV03TileMatrixSet from "@/proj/LV03TileMatrixSet";
import LV95TileMatrixSet from "@/proj/LV95TileMatrixSet";
import StandardTileMatrixSet from "@/proj/StandardTileMatrixSet";
import SwissTileMatrixSet, {
  LV95_RESOLUTIONS,
  SWISSTOPO_TILEGRID_RESOLUTIONS,
  SWISSTOPO_MIN_ZOOM_LEVEL,
  SWISSTOPO_MAX_ZOOM_LEVEL,
} from "@/proj/SwissTileMatrixSet";
import TileMatrixSet, {
  STANDARD_ZOOM_LEVEL_1_25000_MAP,
  SWISS_ZOOM_LEVEL_1_25000_MAP,
} from "@/proj/TileMatrixSet";
import WebMercatorTileMatrixSet from "@/proj/WebMercatorTileMatrixSet";
import WGS84TileMatrixSet from "@/proj/WGS84TileMatrixSet";

export const LV95: LV95TileMatrixSet = new LV95TileMatrixSet();
export const LV03: LV03TileMatrixSet = new LV03TileMatrixSet();
export const WGS84: WGS84TileMatrixSet = new WGS84TileMatrixSet();
export const WEBMERCATOR: WebMercatorTileMatrixSet =
  new WebMercatorTileMatrixSet();

export type * from "@/proj/types";

/** Representation of many (available in this app) projection systems */
export const allCoordinateSystems: TileMatrixSet[] = [
  LV95,
  LV03,
  WGS84,
  WEBMERCATOR,
];

export function getCoordinateSystemByEpsg(
  epsg: string,
): TileMatrixSet | undefined {
  return allCoordinateSystems.find(
    (coordinateSystem) => coordinateSystem.epsg === epsg,
  );
}

interface SwissGeoCoordinateConstants {
  STANDARD_ZOOM_LEVEL_1_25000_MAP: number;
  SWISS_ZOOM_LEVEL_1_25000_MAP: number;
  LV95_RESOLUTIONS: number[];
  SWISSTOPO_TILEGRID_RESOLUTIONS: number[];
  SWISSTOPO_MIN_ZOOM_LEVEL: number;
  SWISSTOPO_MAX_ZOOM_LEVEL: number;
}

const constants: SwissGeoCoordinateConstants = {
  STANDARD_ZOOM_LEVEL_1_25000_MAP,
  SWISS_ZOOM_LEVEL_1_25000_MAP,
  LV95_RESOLUTIONS,
  SWISSTOPO_TILEGRID_RESOLUTIONS,
  SWISSTOPO_MIN_ZOOM_LEVEL,
  SWISSTOPO_MAX_ZOOM_LEVEL,
};

export interface SwissGeoCoordinateCRS {
  LV95: LV95TileMatrixSet;
  LV03: LV03TileMatrixSet;
  WGS84: WGS84TileMatrixSet;
  WEBMERCATOR: WebMercatorTileMatrixSet;
  allCoordinateSystems: TileMatrixSet[];
}

const crs: SwissGeoCoordinateCRS = {
  LV95,
  LV03,
  WGS84,
  WEBMERCATOR,
  allCoordinateSystems,
};
export {
  crs,
  constants,
  TileMatrixSet,
  CoordinateSystemBounds,
  CustomTileMatrixSet,
  StandardTileMatrixSet,
  SwissTileMatrixSet,
};
export default crs;
