import type { FlatExtent } from "@swissgeo/shared";
import type { MapBrowserEvent, Feature as OlFeature, Map as OlMap } from "ol";
import type { Circle as OlCircle, Geometry } from "ol/geom";
import type VectorSource from "ol/source/Vector";
import type { Ref } from "vue";

import { FEATURE_INFO_CLICK_BOX_SIZE_PX } from "@swissgeo/shared";
import { onLongPress, useEventListener } from "@vueuse/core";
import { GeoJSON } from "ol/format";
import { fromCircle } from "ol/geom/Polygon";
import { inject, onUnmounted, shallowRef, watch } from "vue";

import type { MapClickEvent } from "@/types";

import { LONG_PRESS_DELAY } from "@/composables/useOlMapContextMenu.composable";

const CIRCLE_POLYGON_SEGMENTS = 64;

// exported only for testing purposes. If we need this somewhere else, we'll make an
// util outside this file instead.
export function circleToPolygon(feature: OlFeature<Geometry>) {
  // this returns the initial feature if we don't need to transform it.
  // it is necessary, as the OL geoJson writer silently turns circles into
  // empty geometries
  const geometry = feature.getGeometry();
  let serializable = feature;
  if (geometry && geometry.getType() === "Circle") {
    serializable = feature.clone();
    serializable.setGeometry(
      fromCircle(geometry as OlCircle, CIRCLE_POLYGON_SEGMENTS),
    );
  }
  return serializable;
}

/**
 * Narrows a layer source to one that can be queried for features by extent.
 *
 * instanceof VectorLayer is problematic to check, which is why we're not doing it.
 * When using instanceof, we encountered an issue where it would fail because the
 * instance of VectorLayer used to construct the drawings is not the same as the
 * one used to check (which is a possible limitation of a modular approach: we have
 * two instances of the same object, and they don't play nice.)
 *
 * Instead of that, we check that we can retrieve features directly from the map,
 * no matter the kind of Layer it is, or which instance created it..
 */
function isFeatureQueryableSource(source: unknown): source is VectorSource {
  return (
    typeof source === "object" &&
    source !== null &&
    typeof (source as VectorSource).forEachFeatureInExtent === "function"
  );
}

export function useMapClickEvent(
  onClick: (evt: MapClickEvent) => void,
  /** False while a click selects nothing, for example while drawing */
  canSelectFeatures: () => boolean = () => true,
): void {
  const olMap = inject<Ref<OlMap | undefined>>("olMap");
  const format = new GeoJSON();

  let cleanup: (() => void) | null = null;
  const viewportEl = shallowRef<HTMLElement | null>(null);

  // A touch long press opens the position popup. OL also fires a singleclick
  // when the finger lifts, this click must not query the feature info.
  let isLongPress = false;
  onLongPress(
    viewportEl,
    (evt) => {
      if (evt.pointerType !== "mouse") {
        isLongPress = true;
      }
    },
    { delay: LONG_PRESS_DELAY },
  );
  // A long press that ends in a drag fires no singleclick, a new press clears it
  useEventListener(viewportEl, "pointerdown", () => {
    isLongPress = false;
  });

  const handler = (olEvent: { coordinate: number[]; pixel: number[] }) => {
    if (isLongPress) {
      isLongPress = false;
      return;
    }
    const map: OlMap | undefined = olMap?.value;

    if (!map) {
      return;
    }

    const resolution = map.getView().getResolution();
    if (resolution === undefined) {
      return;
    }

    const halfBox = (FEATURE_INFO_CLICK_BOX_SIZE_PX / 2) * resolution;
    const [x, y] = olEvent.coordinate as [number, number];
    const extent: FlatExtent = [
      x - halfBox,
      y - halfBox,
      x + halfBox,
      y + halfBox,
    ];

    const vectorFeaturesPerLayer: Record<string, GeoJSON.Feature[]> = {};

    // we filter out system layers. For example Highlight layers, but if someday
    // we want to have a coordinate grids layer, this would go here too.
    for (const layer of map
      .getAllLayers()
      .filter((layer) => !layer.get("isSystemLayer") as boolean)) {
      // groups and mock layers don't expose getSource()
      if (typeof layer.getSource === "function") {
        const uuid = layer.get("uuid") as string | undefined;
        const source = layer.getSource();

        if (uuid && isFeatureQueryableSource(source)) {
          const featuresFoundInExtent: GeoJSON.Feature[] = [];

          // When we want to introduce vector tiles, we will have to use
          // source.getFeaturesInExtent on those layers instead of
          // source.forEachFeatureInExtent

          source.forEachFeatureInExtent(
            extent,
            (feature: OlFeature<Geometry>) => {
              const json = format.writeFeatureObject(circleToPolygon(feature));
              if (json) {
                featuresFoundInExtent.push(json);
              }
            },
          );

          if (featuresFoundInExtent.length > 0) {
            vectorFeaturesPerLayer[uuid] = featuresFoundInExtent;
          }
        }
      }
    }

    const size = map.getSize() ?? [0, 0];

    onClick({
      coordinate: [x, y],
      pixel: olEvent.pixel as [number, number],
      extent,
      viewportSize: [size[0], size[1]],
      vectorFeaturesPerLayer,
    });
  };

  // The pointer shows that a click selects the feature under the mouse.
  // Only vector features exist in the browser, WMS layers know their features
  // only after the click. A selected feature counts too: a click selects it again.
  let isPointerShown = false;
  const showPointerOverFeature = (olEvent: MapBrowserEvent) => {
    const map = olMap?.value;
    if (!map || olEvent.dragging) {
      return;
    }
    const isOverFeature =
      canSelectFeatures() &&
      map.hasFeatureAtPixel(olEvent.pixel, {
        // Like the click: layers without a uuid (position marker, print frame) do not count
        layerFilter: (layer) =>
          !!layer.get("uuid") && isFeatureQueryableSource(layer.getSource()),
        // Same reach as the click box of the feature info
        hitTolerance: FEATURE_INFO_CLICK_BOX_SIZE_PX / 2,
      });
    // Set only on a change, to keep a cursor that something else has set
    if (isOverFeature !== isPointerShown) {
      isPointerShown = isOverFeature;
      map.getViewport().style.cursor = isOverFeature ? "pointer" : "";
    }
  };

  watch(
    () => olMap?.value,
    (map) => {
      cleanup?.();
      viewportEl.value = map?.getViewport() ?? null;
      if (!map) {
        return;
      }
      map.on("singleclick", handler);
      map.on("pointermove", showPointerOverFeature);
      cleanup = () => {
        map.un("singleclick", handler);
        map.un("pointermove", showPointerOverFeature);
        map.getViewport().style.cursor = "";
        isPointerShown = false;
      };
    },
    { immediate: true },
  );

  onUnmounted(() => cleanup?.());
}
