import type { ComputedRef } from "vue";

import { defineStore } from "pinia";
import { computed, ref } from "vue";

import type {
  FeatureData,
  IdentifyFeature,
  WmsFeatureInfoCapability,
} from "@/types";

interface HoveredFeature {
  layerUuid: string;
  featureId: string;
}

export const useFeaturesStore = defineStore("features", () => {
  const selectedFeaturesByUuid = ref<Record<string, FeatureData[]>>({});
  const preSelectedFeaturesByUuid = ref<Record<string, IdentifyFeature[]>>({});
  /** The feature under the mouse in the feature info list, drawn stronger on the map */
  const hoveredFeature = ref<HoveredFeature>();
  /**
   * For each layer, its feature info capabilities. Only populated by queryable
   * WMS layers.
   */
  const wmsCapabilitiesByUuid = ref<Record<string, WmsFeatureInfoCapability>>(
    {},
  );

  // wrap geometries in a geoJSON for the viewer to render as a geoJSON
  const getFeaturesGeoJSON: ComputedRef<GeoJSON.FeatureCollection> = computed(
    () => {
      return {
        type: "FeatureCollection",
        features: Object.entries(selectedFeaturesByUuid.value).flatMap(
          ([layerUuid, features]) =>
            features.map((feature) => {
              return {
                type: "Feature",
                geometry: feature.geometry,
                properties: {
                  layerUuid,
                  featureId: feature.featureId,
                  isHovered:
                    hoveredFeature.value?.layerUuid === layerUuid &&
                    hoveredFeature.value.featureId === feature.featureId,
                },
              };
            }),
        ),
      };
    },
  );

  const getShareableFeaturesIdsByUuid = computed(() =>
    Object.fromEntries(
      Object.entries(selectedFeaturesByUuid.value)
        .filter(([_, features]) =>
          features.some(
            (feature) =>
              feature.content.kind === "html" && feature.content.shareable,
          ),
        )
        .map(([uuid, features]) => [
          uuid,
          features.map((feature) => feature.featureId),
        ]),
    ),
  );

  const hasSelectedFeatures = computed(
    () => Object.keys(selectedFeaturesByUuid.value).length > 0,
  );

  function setHoveredFeature(feature: HoveredFeature | undefined): void {
    const current = hoveredFeature.value;
    // The map draws the selection again on each change, so the same feature changes nothing
    if (
      feature?.layerUuid === current?.layerUuid &&
      feature?.featureId === current?.featureId
    ) {
      return;
    }
    hoveredFeature.value = feature;
  }

  function setSelection(featuresPerLayer: Record<string, FeatureData[]>): void {
    hoveredFeature.value = undefined;
    selectedFeaturesByUuid.value = Object.fromEntries(
      Object.entries(featuresPerLayer).filter(
        ([, features]) => features.length > 0,
      ),
    );
  }

  function removeSelection(layerUuid: string): void {
    if (hoveredFeature.value?.layerUuid === layerUuid) {
      hoveredFeature.value = undefined;
    }
    delete selectedFeaturesByUuid.value[layerUuid];
  }

  function getWmsCapability(
    uuid: string,
  ): WmsFeatureInfoCapability | undefined {
    return wmsCapabilitiesByUuid.value[uuid];
  }

  function setWmsCapability(
    uuid: string,
    capability: WmsFeatureInfoCapability,
  ): void {
    wmsCapabilitiesByUuid.value[uuid] = capability;
  }

  function clearWmsCapability(uuid: string): void {
    delete wmsCapabilitiesByUuid.value[uuid];
  }

  // The following functions are used by the state sharing

  function addSelection(layerUuid: string, features: FeatureData[]): void {
    if (features.length) {
      selectedFeaturesByUuid.value[layerUuid] = features;
    }
  }

  function addFeaturePreselection(
    uuid: string,
    identifyFeatures: IdentifyFeature[],
  ) {
    preSelectedFeaturesByUuid.value[uuid] = identifyFeatures;
  }
  function consumeFeaturePreselection(
    uuid: string,
  ): IdentifyFeature[] | undefined {
    if (preSelectedFeaturesByUuid.value[uuid]) {
      const featuresPreselection = preSelectedFeaturesByUuid.value[uuid];
      delete preSelectedFeaturesByUuid.value[uuid];
      return featuresPreselection;
    }
    return;
  }

  function $reset(): void {
    selectedFeaturesByUuid.value = {};
    hoveredFeature.value = undefined;
  }

  return {
    selectedFeaturesByUuid,
    wmsCapabilitiesByUuid,
    hoveredFeature,
    // GETTERS
    getFeaturesGeoJSON,
    getShareableFeaturesIdsByUuid,
    hasSelectedFeatures,
    // ACTIONS
    addSelection,
    addFeaturePreselection,
    consumeFeaturePreselection,
    setSelection,
    removeSelection,
    setHoveredFeature,
    $reset,
    getWmsCapability,
    setWmsCapability,
    clearWmsCapability,
  };
});
