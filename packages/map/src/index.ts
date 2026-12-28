import "./stylesheet.css";
import useAddLayerToMap from "./composables/useAddLayerToMap.composable";
import MapModule from "./MapModule.vue";
import OpenLayersMouseTracker from "./openlayers/OpenLayersMouseTracker.vue";
import OpenLayersScale from "./openlayers/OpenLayersScale.vue";
import usePositionStore from "./stores/position";

export * from "./stores/map";
export * from "./composables/useMap.composable";
// importing as "type" doesn't work with the DTS bundler somehow
// eslint-disable-next-line @typescript-eslint/consistent-type-exports
export * from "@/types/layers";
export type * from "@/types/clickHandling";
import * as PROJECTION_EPSG from "./composables/types.d";

export {
  default as coordinateFormat,
  LV95Format,
  LV03Format,
  WGS84Format,
  UTMFormat,
  MGRSFormat,
} from "./utils/coordinates/coordinateFormat";
export type { CoordinateFormat } from "./utils/coordinates/coordinateFormat";
export {
  KMZ_MAX_DECOMPRESSED_SIZE_MB,
  MAX_KMZ_ENTRIES,
} from "./composables/olKMZLayer.composable";
export { canReadGeoTIFF } from "./utils/canReadGeoTIFF";
export { buildWmtsOptions } from "./utils/buildWmtsOptions";
export type { BuildWmtsOptionsConfig } from "./utils/buildWmtsOptions";
export type { FeatureCollectionWithCrs } from "./utils/geoJsonUtils";
export {
  MapModule,
  OpenLayersScale as OLMapScale,
  OpenLayersMouseTracker as OLMapMouseTracker,
  usePositionStore,
  useAddLayerToMap,
  PROJECTION_EPSG,
};
