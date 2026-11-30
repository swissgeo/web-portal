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
  <UAlert
    v-if="isEnabled('enablePositionPopup')"
    v-show="isVisible"
    :title="t('map.contextMenuPopup.title')"
    color="neutral"
    variant="outline"
    :close="{
      color: 'primary',
      variant: 'ghost',
      size: 'xs',
      square: true,
    }"
    :ui="{
      root: 'rounded-md p-4 pb-8',
      title: 'font-semibold text-highlighted border-b border-default pb-4',
      description: 'mt-2',
    }"
    @update:open="close"
    @click.stop
  >
    <template #description>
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
    </template>
  </UAlert>
  <UAlert
    v-else
    color="neutral"
    variant="outline"
    :ui="{
      root: 'light rounded-md px-2 py-1',
      description: 'text-xs font-medium text-highlighted',
    }"
    @click.stop
  >
    <template #description>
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
    </template>
  </UAlert>
</template>
