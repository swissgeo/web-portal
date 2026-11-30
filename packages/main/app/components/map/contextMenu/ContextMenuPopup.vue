<script setup lang="ts">
import { usePositionStore } from "@swissgeo/map";
import { useI18n } from "vue-i18n";

defineProps<{
  coordinate: [number, number] | null;
  isVisible: boolean;
  close: () => void;
}>();

const positionStore = usePositionStore();
const { t } = useI18n();
const { isEnabled } = useFeatureFlags();
const { cmsUrl } = useCmsUrl();

const tabs = computed(() => [
  { label: t("map.contextMenuPopup.tabPosition"), slot: "position" as const },
  {
    label: t("map.contextMenuPopup.tabShare"),
    slot: "share" as const,
    disabled: true,
  },
]);
</script>

<template>
  <div
    v-if="isEnabled('enablePositionPopup')"
    v-show="isVisible"
    class="overflow-hidden rounded-md bg-default p-4 pb-8 text-default shadow-lg ring-1 ring-default"
    @click.stop
  >
    <div
      class="mb-2 flex items-center justify-between border-b border-default pb-4"
    >
      <span class="text-sm font-semibold text-highlighted">{{
        t("map.contextMenuPopup.title")
      }}</span>
      <div class="flex items-center gap-1">
        <UButton
          icon="i-lucide-x"
          color="primary"
          variant="ghost"
          square
          size="xs"
          @click="close"
        />
      </div>
    </div>

    <UTabs
      :items="tabs"
      color="primary"
      variant="link"
      size="sm"
      :unmount-on-hide="false"
      :ui="{
        trigger:
          'data-[state=active]:text-primary-900 dark:data-[state=active]:text-primary-50 data-[state=inactive]:text-primary font-medium',
        indicator: 'bg-primary-900 dark:bg-primary-50',
      }"
    >
      <template #position>
        <MapContextMenuPopupPosition
          :coordinate="coordinate"
          :projection="positionStore.projection"
        />
      </template>
      <template #share>
        <MapContextMenuPopupShare />
      </template>
    </UTabs>
  </div>
  <div
    v-else
    class="light overflow-hidden rounded-md bg-default px-2 py-1 text-xs font-medium text-highlighted shadow-lg ring-1 ring-default"
    @click.stop
  >
    <p>{{ t("map.contextMenuPopup.featureFlag.notAvailable") }}</p>
    <UButton
      :to="cmsUrl(t('toolbox.featureFlag.links.roadmap'))"
      variant="link"
      size="xs"
      target="_blank"
      class="mt-2"
      :ui="{
        base: 'p-0',
      }"
    >
      {{ t("map.contextMenuPopup.featureFlag.workingOnIt") }}
    </UButton>
  </div>
</template>
