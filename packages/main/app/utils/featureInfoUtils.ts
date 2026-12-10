import type { GmlReader, LayerSource } from "@swissgeo/feature";

import { sourceToLayerRequest } from "@swissgeo/feature";
import GeoJSON from "ol/format/GeoJSON";
import WMSGetFeatureInfo from "ol/format/WMSGetFeatureInfo";

export function getUrlTemplate(layerSource: LayerSource) {
  return sourceToLayerRequest(layerSource)?.urlTemplate;
}

// Same reader as web-mapviewer (features.api.js). MapServer WMS (e.g. geodienste.ch)
// answers only GML, which carries the geometry for the map highlight.
export const readGml: GmlReader = (gml) => {
  const features = new WMSGetFeatureInfo().readFeatures(gml);
  // The bounding box is no attribute of the object
  features.forEach((feature) => feature.unset("boundedBy"));
  return new GeoJSON().writeFeaturesObject(features) as ReturnType<GmlReader>;
};
