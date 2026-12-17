<script lang="ts" setup>
import { useLayerStore } from "@swissgeo/layers";
import { useSearchStore } from "@swissgeo/skeleton";
import { displayModeKey } from "~/types/injectionKeys";

import { useEnvironment } from "@/composables/useEnvironment";

const geolocationStore = useGeolocationStore();
const layerStore = useLayerStore();
const searchStore = useSearchStore();
const mapViewStore = useMapViewStore();

const { sources: attributionSources } = useAttributionSources(
  computed(() => layerStore.layers),
  computed(() => layerStore.backgroundLayer),
);

// the layer the compare slider clips: the topmost visible overlay (the
// background/basemap is excluded by the store getter and never clipped)
const topVisibleLayer = computed(() => mapViewStore.visibleLayers.at(-1));

watch(topVisibleLayer, (layer) => {
  if (!layer && mapViewStore.isCompareSliderActive) {
    mapViewStore.setCompareSliderActive(false);
  }
});

const showAdditionalMapUi = computed(
  () => !mapViewStore.isFullscreenModeActive,
);

const { isDebugToolsEnabled } = useEnvironment();

const displayMode = inject(displayModeKey, "web");
</script>

<template>
  <BaseMapViewer
    :display-mode="displayMode"
    :compare-slider-active="mapViewStore.isCompareSliderActive"
    :compare-ratio="mapViewStore.compareRatio"
    :compare-slider-clipped-layer="topVisibleLayer"
    @update:compare-ratio="mapViewStore.setCompareRatio"
  >
    <template #context-menu-popup="{ coordinate, isVisible, close }">
      <MapContextMenuPopup
        class="w-110"
        :coordinate="coordinate"
        :is-visible="isVisible"
        :close="close"
      />
    </template>
    <template #map-ui>
      <LazyMapOpenLayersGeolocationFeedback
        v-if="
          geolocationStore.active &&
          geolocationStore.position &&
          displayMode === 'web'
        "
      />
      <!-- lazy on purpose: a static import would pull its ol modules into the
           server bundle even while the v-if is false, and they cannot be
           evaluated during SSR -->
      <LazyMapOpenLayersSearchMarker
        v-if="searchStore.pinnedCoordinate && displayMode === 'web'"
      />
      <LazyMapEasterEggs v-if="displayMode === 'web'" />
      <LazyGeogesser v-if="displayMode === 'web'" />
      <MapAttributionList
        v-if="displayMode === 'web'"
        :sources="attributionSources"
        :is-fullscreen="mapViewStore.isFullscreenModeActive"
      />
      <LazyMapElevationWindow v-if="showAdditionalMapUi" />
    </template>
    <template #after>
      <DebugPanel
        v-if="
          showAdditionalMapUi && displayMode === 'web' && isDebugToolsEnabled
        "
        class="fixed bottom-36 left-4 z-3 md:bottom-8 md:left-[calc(var(--sidebar-width)+(--spacing(4)))]"
      ></DebugPanel>
      <MapTimeSliderButton />
    </template>
  </BaseMapViewer>
</template>
