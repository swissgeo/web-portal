import type { Lang } from "@/language";

// System Constants
export const ALLOWED_LANGUAGES: Lang[] = ["de", "fr", "en", "it", "rm"];
export const DRAWING_LAYER_ID = "user-drawing-layer";
export const HIGHLIGHT_LAYER_ID = "selected-features-highlight-layer";

// URL param providing the ID to a state on service-portal-state
export const URL_PARAM_STATE = "state";

// Size of the box around a map click that is queried for feature info. The
// map builds the box, identify gets the same size to know the map scale.
export const FEATURE_INFO_CLICK_BOX_SIZE_PX = 20;

// Projection constants
export const EPSG_4326_WGS84: string = "EPSG:4326";
export const EPSG_2056_CH1903: string = "EPSG:2056";

export const EPSG_2056_BOUNDING_BOX = [2420000, 1030000, 2900000, 1350000];
