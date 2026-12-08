<script setup lang="ts">
import type { Layer } from "@swissgeo/layers";
import type { Dataset } from "@swissgeo/ogc";

import { useLayerStore, makeServerLayer } from "@swissgeo/layers";
import { computedAsync } from "@vueuse/core";

import BackgroundSelectorEntry from "./BackgroundSelectorEntry.vue";
import {
  AVAILABLE_BACKGROUNDS,
  getBackgroundTranslationKey,
} from "./constants";

const { locale, t } = useI18n();
const layerStore = useLayerStore();
const currentBackground = computed(() => layerStore.backgroundLayer);
const open = defineModel<boolean>("open", { default: false });

const currentBackgroundLabel = computed(() =>
  t(getBackgroundTranslationKey(currentBackground.value)),
);

const catalogItemsUrl = useCatalogItemsUrl();

const backgroundRecords = computed(async () => {
  const promises: Promise<Dataset>[] = [];
  for (const backgroundId of Object.values(AVAILABLE_BACKGROUNDS)) {
    const url = new URL(catalogItemsUrl(backgroundId));

    url.searchParams.set("lang", locale.value);

    promises.push($fetch(url.toString()));
  }

  const values = await Promise.all(promises);
  return Promise.all(values.map((record: Dataset) => makeServerLayer(record)));
});

const toaster = useToaster();
const sortedBackgroundLayersWithNull = computedAsync<(Layer | null)[]>(
  async () => [...(await backgroundRecords.value), null],
  [null],
  // Without the backgrounds the map stays empty.
  { onError: () => toaster.showMapUnavailable() },
);

watch(
  sortedBackgroundLayersWithNull,
  (backgrounds) => {
    // Don't override a background that was already restored (e.g. from sessionStorage)
    if (currentBackground.value !== undefined) {
      return;
    }
    // as soon as the layer data is ready for the backgrounds, select
    // pixelkarte-farbe
    const defaultBackgroundId = AVAILABLE_BACKGROUNDS.colorMap;
    const defaultBackground = backgrounds.find((background) => {
      return (
        background &&
        background.data &&
        typeof background.data === "object" &&
        "id" in background.data &&
        background?.data?.id === defaultBackgroundId
      );
    });

    const fallbackBackground = backgrounds.find(
      (background): background is Layer => {
        return background !== null;
      },
    );
    layerStore.setBackground(defaultBackground ?? fallbackBackground ?? null);
  },
  { once: true },
);

function selectBackground(backgroundLayer: Layer | null) {
  layerStore.setBackground(backgroundLayer);
}
</script>

<template>
  <UCollapsible
    v-model:open="open"
    class="flex w-full flex-col-reverse gap-4 rounded-lg"
    :class="{ 'bg-elevated': open }"
    :ui="{
      root: 'p-2',
    }"
  >
    <UFormField
      :label="t('backgroundLayers.label')"
      :ui="{
        label: 'text-xs',
      }"
    >
      <UButton
        data-testid="background-selector-toggle"
        :label="currentBackgroundLabel"
        color="neutral"
        variant="soft"
        :trailing-icon="open ? 'i-lucide-chevron-up' : 'i-lucide-chevron-down'"
        :ui="{
          base: 'rounded-lg bg-elevated px-2.5 py-1.5 text-highlighted hover:bg-elevated',
          trailingIcon: 'text-accent',
        }"
        block
      />
    </UFormField>
    <template #content>
      <div
        data-testid="background-selector-list"
        class="grid h-[min(14rem,30dvh)] grid-cols-2 gap-2"
      >
        <BackgroundSelectorEntry
          v-for="(backgroundLayer, idx) in sortedBackgroundLayersWithNull"
          :key="idx"
          :backgroundLayer="backgroundLayer"
          :isCurrent="backgroundLayer?.layerUrl === currentBackground?.layerUrl"
          @click="selectBackground(backgroundLayer)"
        />
      </div>
    </template>
  </UCollapsible>
</template>
