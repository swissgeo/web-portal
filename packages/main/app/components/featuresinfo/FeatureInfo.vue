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
    class="px-4 pb-4"
    :ui="{
      item: 'border-b-0',
      trailingIcon: 'hidden',
      trigger:
        'px-2 py-2 font-normal text-muted hover:bg-elevated data-[state=open]:text-highlighted',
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
