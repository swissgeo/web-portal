import type { GmlReader, LayerSource } from "@swissgeo/feature";
import type { Feature } from "ol";

import { sourceToLayerRequest } from "@swissgeo/feature";
import GeoJSON from "ol/format/GeoJSON";
import WMSGetFeatureInfo from "ol/format/WMSGetFeatureInfo";

export function getUrlTemplate(layerSource: LayerSource) {
  return sourceToLayerRequest(layerSource)?.urlTemplate;
}

// Same reader as web-mapviewer (features.api.js). MapServer WMS (e.g. geodienste.ch)
// answers only GML, which carries the geometry for the map highlight.
export const readGml: GmlReader = (gml) => {
  const doc = new DOMParser().parseFromString(gml, "text/xml");
  const layerTitles = readLayerTitles(doc);
  if (layerTitles.size === 0) {
    return toGeoJson(new WMSGetFeatureInfo().readFeatures(doc));
  }
  // ol drops the layer of a feature, so each layer is read on its own
  return {
    features: [...layerTitles].flatMap(([layerName, title]) => {
      const { features = [] } = toGeoJson(
        new WMSGetFeatureInfo({ layers: [layerName] }).readFeatures(doc),
      );
      return features.map((feature, index) => ({
        ...feature,
        label: title && features.length > 1 ? `${title} ${index + 1}` : title,
      }));
    }),
  };
};

/** The layers of a MapServer answer: <x_layer><gml:name>Title</gml:name>...</x_layer> */
function readLayerTitles(doc: Document): Map<string, string | undefined> {
  const root = doc.documentElement;
  if (root.localName !== "msGMLOutput") {
    return new Map();
  }
  return new Map(
    Array.from(root.children).map((layer) => [
      // ol names the layers without this suffix
      layer.localName.replace("_layer", ""),
      Array.from(layer.children)
        .find((child) => child.localName === "name")
        ?.textContent?.trim() || undefined,
    ]),
  );
}

function toGeoJson(features: Feature[]): ReturnType<GmlReader> {
  // The bounding box is no attribute of the object
  features.forEach((feature) => feature.unset("boundedBy"));
  return new GeoJSON().writeFeaturesObject(features) as ReturnType<GmlReader>;
}
