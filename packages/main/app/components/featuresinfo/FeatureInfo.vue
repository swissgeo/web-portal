<script lang="ts" setup>
import type { AccordionItem, TabsItem } from "@nuxt/ui";

import { useFeaturesStore } from "@swissgeo/feature";
import { useLayerStore } from "@swissgeo/layers";

import FeatureInfoLayerPage from "./FeatureInfoLayerPage.vue";

// Stacked shows every layer below the other, for narrow screens
const { isStacked = false } = defineProps<{ isStacked?: boolean }>();

const featureStore = useFeaturesStore();
const layerStore = useLayerStore();

const featureDataByUuid = computed(() => featureStore.selectedFeaturesByUuid);

// The stacked list and the tabs show the same layers
const tabs: Ref<Array<AccordionItem & TabsItem>> = computed(() =>
  Object.entries(featureDataByUuid.value).map(([layerUuid, featuresData]) => {
    const layer = layerStore.getLayer(layerUuid);
    return {
      value: layerUuid,
      label: layer?.info?.displayName ?? layer?.humanId ?? layerUuid,
      featuresData,
    };
  }),
);

const active = ref(tabs.value[0]?.value);

watch(featureDataByUuid, () => {
  active.value = tabs.value[0]?.value;
});
</script>
<template>
  <!-- A single layer opens at once, several start closed so all their names fit -->
  <UAccordion
    v-if="isStacked"
    :items="tabs"
    type="multiple"
    :default-value="tabs.length === 1 ? Object.keys(featureDataByUuid) : []"
    class="px-4 pb-4"
    :ui="{
      item: 'border-b-0',
      trailingIcon: 'hidden',
      trigger:
        'px-2 py-2 font-normal text-muted hover:bg-elevated data-[state=open]:bg-elevated data-[state=open]:text-highlighted',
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
  <UTabs
    v-else
    v-model="active"
    :items="tabs"
    data-testid="feature-info-tabs"
    :ui="{ content: 'max-h-[33vh] overflow-y-auto' }"
  >
    <template #default="{ item }">
      <UTooltip :text="item.label">
        <span class="max-w-40 truncate">{{ item.label }}</span>
      </UTooltip>
    </template>

    <template #content="{ item }">
      <FeatureInfoLayerPage :features-data="item.featuresData" />
    </template>
  </UTabs>
</template>
