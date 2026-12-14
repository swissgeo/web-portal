<script lang="ts" setup>
import type { AccordionItem } from "@nuxt/ui";

import { useFeaturesStore } from "@swissgeo/feature";
import { useLayerStore } from "@swissgeo/layers";

import FeatureInfoLayerPage from "./FeatureInfoLayerPage.vue";

const featureStore = useFeaturesStore();
const layerStore = useLayerStore();

const featureDataByUuid = computed(() => featureStore.selectedFeaturesByUuid);

const layerItems: Ref<AccordionItem[]> = computed(() =>
  Object.entries(featureDataByUuid.value).map(([layerUuid, featuresData]) => {
    const layer = layerStore.getLayer(layerUuid);
    return {
      value: layerUuid,
      label: layer?.info?.displayName ?? layer?.humanId ?? layerUuid,
      featuresData,
    };
  }),
);
</script>
<template>
  <!-- A single layer opens at once, several start closed so all their names fit -->
  <UAccordion
    :items="layerItems"
    type="multiple"
    :default-value="
      layerItems.length === 1 ? Object.keys(featureDataByUuid) : []
    "
    :ui="{
      root: 'flex flex-col gap-2',
      item: 'border-b-0',
      trailingIcon: 'hidden',
      // Colours from Figma, same as the catalog tree (LayerCatalogTree.vue)
      trigger:
        'rounded-md py-1 ps-1 pe-2 text-accent hover:bg-accent-50 data-[state=open]:text-accent-active dark:hover:bg-accent-800',
    }"
    data-testid="feature-info-sections"
  >
    <template #leading="{ open }">
      <UIcon
        :name="open ? 'i-lucide-chevron-down' : 'i-lucide-chevron-right'"
        class="size-4 shrink-0"
      />
    </template>
    <template #content="{ item }">
      <FeatureInfoLayerPage :features-data="item.featuresData" />
    </template>
  </UAccordion>
</template>
