<script setup lang="ts">
import { usePositionStore } from "@swissgeo/map";
import { useI18n } from "vue-i18n";

const { coordinate, enabled } = defineProps<{
  coordinate: [number, number] | null;
  enabled: boolean;
}>();

const positionStore = usePositionStore();
const { t } = useI18n();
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
  <UTabs
    v-if="enabled"
    :items="tabs"
    color="primary"
    variant="link"
    size="sm"
    :unmount-on-hide="false"
    data-testid="context-menu-tabs"
    :ui="{
      trigger:
        'data-[state=active]:text-primary-900 dark:data-[state=active]:text-primary-50 data-[state=inactive]:text-muted font-medium text-sm py-1 px-2',
      indicator: 'bg-primary-900 dark:bg-primary-50',
    }"
  >
    <template #default="{ item }">
      <UPopover
        v-if="item.disabled"
        mode="hover"
        enable-touch
        :content="{ side: 'bottom', sideOffset: 8 }"
      >
        <span :data-testid="`context-menu-${item.slot}-tab`">{{
          item.label
        }}</span>
        <template #content>
          <div
            class="max-w-52 px-3 py-2 text-xs font-medium text-highlighted"
            data-testid="context-menu-share-tooltip"
          >
            <p>{{ t("toolbox.featureFlag.notAvailable") }}</p>
            <UButton
              :to="cmsUrl(t('toolbox.featureFlag.links.roadmap'))"
              variant="link"
              size="xs"
              target="_blank"
              class="mt-2"
              data-testid="context-menu-share-tooltip-link"
              :ui="{
                base: 'p-0',
              }"
            >
              {{ t("toolbox.featureFlag.workingOnIt") }}
            </UButton>
          </div>
        </template>
      </UPopover>
      <span v-else :data-testid="`context-menu-${item.slot}-tab`">
        {{ item.label }}
      </span>
    </template>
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
  <template v-else>
    <p
      class="text-xs font-medium text-highlighted"
      data-testid="context-menu-feature-flag"
    >
      {{ t("map.contextMenuPopup.featureFlag.notAvailable") }}
    </p>
    <UButton
      :to="cmsUrl(t('toolbox.featureFlag.links.roadmap'))"
      variant="link"
      size="xs"
      target="_blank"
      class="mt-2"
      data-testid="context-menu-feature-flag-link"
      :ui="{
        base: 'p-0',
      }"
    >
      {{ t("map.contextMenuPopup.featureFlag.workingOnIt") }}
    </UButton>
  </template>
</template>
