<script lang="ts" setup>
// this component holds an accordion with all selected features from one layer.

import type { AccordionItem } from "@nuxt/ui";
import type { FeatureData } from "@swissgeo/feature";

import { LAYER_ERROR_FEATURE_ID, useFeaturesStore } from "@swissgeo/feature";

import FeatureInfoContent from "@/components/featuresinfo/FeatureInfoContent.vue";

const { t } = useI18n();
const featureStore = useFeaturesStore();

const { layerUuid, featuresData } = defineProps<{
  layerUuid: string;
  featuresData: FeatureData[];
}>();

// A failed layer has only a stand-in feature, it shows the note without a row
const isLayerError = computed(
  () => featuresData[0]?.featureId === LAYER_ERROR_FEATURE_ID,
);

const accordionItems: Ref<AccordionItem[]> = computed(() =>
  featuresData.map((featureData, index) => {
    return {
      // A feature without a name of its own is named by its number
      label:
        featureData.label || t("featureInfo.object", { number: index + 1 }),
      featureData,
    };
  }),
);

// Touch has no hover: a tap would leave the feature drawn strong
function markHovered(event: PointerEvent, featureId: string) {
  if (event.pointerType !== "mouse") {
    return;
  }
  featureStore.setHoveredFeature({ layerUuid, featureId });
}

function clearHovered() {
  featureStore.setHoveredFeature(undefined);
}
</script>

<template>
  <div v-if="isLayerError" class="ps-7.5 pt-0.5">
    <FeatureInfoContent :feature-data="featuresData[0]!" />
  </div>
  <!-- A single feature opens at once, several start closed so all their names fit -->
  <UAccordion
    v-else
    :items="accordionItems"
    type="multiple"
    :default-value="accordionItems.length === 1 ? ['0'] : []"
    :ui="{
      root: 'flex flex-col gap-0.5 ps-7.5 pt-0.5',
      // A closed feature looks like a closed layer (FeatureInfo.vue)
      item: 'rounded-md border-b-0 data-[state=open]:bg-elevated',
      trigger:
        'rounded-md py-1 ps-1 pe-2 text-accent hover:bg-accent-50 data-[state=open]:text-accent-active dark:hover:bg-accent-800',
      // The whole row width reacts to the mouse
      label: 'flex-1',
      body: 'px-2 pb-2 text-xs',
      trailingIcon: 'hidden',
    }"
    data-testid="feature-info-layer-page"
  >
    <template #leading="{ open }">
      <UIcon
        :name="open ? 'i-lucide-chevron-down' : 'i-lucide-chevron-right'"
        class="size-4 shrink-0"
      />
    </template>
    <template #default="{ item }">
      <span
        class="block"
        @pointerenter="markHovered($event, item.featureData.featureId)"
        @pointerleave="clearHovered"
      >
        {{ item.label }}
      </span>
    </template>
    <template #body="{ item }">
      <div
        @pointerenter="markHovered($event, item.featureData.featureId)"
        @pointerleave="clearHovered"
      >
        <FeatureInfoContent :feature-data="item.featureData" />
      </div>
    </template>
  </UAccordion>
</template>
