// identify strategy should always receive an extent. If during implementation, we notice
// it is impossible to do and need to be able to send points, we'll need this constant.
// Which means, this constant might be removed by the end of the implementation of the feature
// module
export const IDENTIFY_TOLERANCE_PX = 10;

// The identify imageDisplay param needs the DPI of the map, standardized to 96
export const IDENTIFY_DPI = 96;

// in the old viewer, there was a limit, and the possibility to load more if needed.
export const FEATURE_LIMIT = 10;

// Feature id of the stand-in feature of a layer whose request failed. The
// viewer shows a "not available" note for this layer.
export const LAYER_ERROR_FEATURE_ID = "layer-error";
