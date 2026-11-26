<script lang="ts" setup>
import type { Layer as MapLayer } from "@swissgeo/map";

import { useLayerStore } from "@swissgeo/layers";
import { useSidebarStore, SidebarType } from "@swissgeo/skeleton";
import { useSortable } from "@vueuse/integrations/useSortable";
import { computed, useTemplateRef } from "vue";
import { useI18n } from "vue-i18n";

import LayerCartEntry from "./LayerCartEntry.vue";

const { t } = useI18n();
const layerStore = useLayerStore();
const mapViewStore = useMapViewStore();
const { mapLayers, isHidden = false } = defineProps<{
  mapLayers: Ref<MapLayer[]>;
  isHidden?: boolean;
}>();

// The store keeps the layers bottom-to-top, the panel shows them top-to-bottom,
// so each entry carries the index it has in the store
const sortedLayers = computed(() => {
  const entries = mapLayers.value
    .map((layer, layerIndex) => ({ layer, layerIndex }))
    .reverse();
  if (layerStore.backgroundLayer) {
    entries.pop();
  }

  return entries;
});

const layerCartRef = useTemplateRef<HTMLUListElement>("layerCartRef");

// The list is reordered through the store, not by letting Sortable mutate
// sortedLayers directly (it is a computed, and its display order does not map
// 1:1 to the store's), so the default onUpdate is replaced entirely.
useSortable(layerCartRef, sortedLayers, {
  handle: ".layer-reorder-handle",
  animation: 150,
  ghostClass: "opacity-40",
  onUpdate({ oldIndex, newIndex }) {
    if (oldIndex === undefined || newIndex === undefined) {
      return;
    }

    const draggedLayer = sortedLayers.value[oldIndex]?.layer;
    const targetLayerIndex = sortedLayers.value[newIndex]?.layerIndex;
    if (draggedLayer && targetLayerIndex !== undefined) {
      mapViewStore.setLayerIndex(draggedLayer.uuid, targetLayerIndex);
    }
  },
});

const uiStore = useSidebarStore();

// The mobile drawer starts its drag on pointerdown. Stopping it here keeps the
// drawer still while a layer or its opacity is dragged, and Sortable still
// gets the event, because it listens on this same list.
function keepDrawerStill(event: PointerEvent) {
  if (
    event.target instanceof Element &&
    event.target.closest("[data-vaul-no-drag]")
  ) {
    event.stopPropagation();
  }
}

function openLayerCatalog() {
  uiStore.setSidebar(SidebarType.GEOCATALOG_TREE);
}
</script>

<template>
  <!-- In the mobile drawer the whole cart scrolls, so the header sticks like
       the other panel headers -->
  <div
    v-show="!isHidden"
    class="sticky top-0 z-10 flex items-center justify-between gap-2 bg-default p-4 after:absolute after:start-4 after:end-0 after:bottom-0 after:border-b after:border-default"
  >
    <!-- h2 carries global heading styles (see main.css), which do not fit a
         panel header, hence the h3 -->
    <h3 class="text-lg leading-normal font-semibold text-highlighted">
      {{ t("menu.map") }}
    </h3>
    <!-- On mobile the footer opens the catalog -->
    <UButton
      data-testid="open-layer-catalog"
      color="primary"
      variant="outline"
      size="xs"
      class="cursor-pointer text-tiny max-md:hidden"
      @click="openLayerCatalog"
    >
      {{ t("menu.openLayerCatalog") }}
    </UButton>
  </div>

  <ul
    v-show="!isHidden"
    ref="layerCartRef"
    @pointerdown="keepDrawerStill"
    data-testid="layer-cart"
    class="mt-2.5 flex min-w-0 flex-1 [scrollbar-gutter:stable] flex-col gap-2 overflow-y-auto px-2 py-1.5"
  >
    <LayerCartEntry
      v-for="{ layer, layerIndex } in sortedLayers"
      :key="layer.uuid"
      :layerIndex="layerIndex"
      :layer="layer"
    />
  </ul>
</template>
