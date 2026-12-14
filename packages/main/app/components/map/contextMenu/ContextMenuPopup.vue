<script setup lang="ts">
import { MapPin } from "@lucide/vue";
import { useFeaturesStore } from "@swissgeo/feature";
import { useSidebarStore } from "@swissgeo/skeleton";
import { panelSnapPointKey } from "~/types/injectionKeys";
import { useI18n } from "vue-i18n";

import ResponsivePanel from "@/components/sidebar/ResponsivePanel.vue";

import ContextMenuPopupContent from "./ContextMenuPopupContent.vue";

const props = defineProps<{
  coordinate: [number, number] | null;
  isVisible: boolean;
  close: () => void;
}>();

const { t } = useI18n();
const { isEnabled } = useFeatureFlags();
const isDesktop = useIsDesktop();
const sidebarStore = useSidebarStore();
const featuresStore = useFeaturesStore();

provide(panelSnapPointKey, ref(null));

const isPositionAvailable = computed(() => isEnabled("enablePositionPopup"));

watch(
  [() => props.isVisible, isDesktop],
  ([visible, desktop]) => {
    // Only one drawer shows at a time: this one, a map panel or the feature info
    if (visible && !desktop) {
      sidebarStore.closeSidebar();
      featuresStore.$reset();
    }
  },
  { immediate: true },
);

watch(
  () => sidebarStore.currentSidebar,
  (sidebar) => {
    if (sidebar && props.isVisible && !isDesktop.value) {
      props.close();
    }
  },
);
</script>

<template>
  <div
    v-show="isVisible"
    class="pointer-events-none flex flex-col items-center"
    data-testid="context-menu-popup"
  >
    <MapPin
      aria-hidden="true"
      class="pointer-events-none size-14 fill-[#D4311F] text-[#D4311F] drop-shadow-md [&>circle]:fill-none"
      :style="{
        maskImage:
          'radial-gradient(circle at 50% 41.667%, transparent 7px, black 7.5px)',
        WebkitMaskImage:
          'radial-gradient(circle at 50% 41.667%, transparent 7px, black 7.5px)',
      }"
      data-testid="context-menu-pin"
    />
    <template v-if="isDesktop">
      <UAlert
        v-if="isPositionAvailable"
        :title="t('map.contextMenuPopup.title')"
        color="neutral"
        variant="outline"
        class="pointer-events-auto mt-2.5 w-full"
        data-testid="context-menu-desktop"
        :close="{
          color: 'neutral',
          variant: 'link',
          size: 'xs',
          square: true,
        }"
        :ui="{
          root: 'max-h-96 overflow-y-auto overscroll-contain rounded-md p-4 pb-8',
          title:
            'font-semibold text-highlighted border-b border-default pb-4 text-base',
          description: 'mt-2',
          close: 'text-accent',
        }"
        @update:open="close"
        @click.stop
        @click.right.stop
        @wheel.stop
      >
        <template #description>
          <ContextMenuPopupContent :coordinate :enabled="true" />
        </template>
      </UAlert>
      <UAlert
        v-else
        color="neutral"
        variant="outline"
        class="pointer-events-auto mt-2.5 w-full"
        data-testid="context-menu-desktop"
        :close="{
          color: 'neutral',
          variant: 'ghost',
          size: 'xs',
          square: true,
        }"
        :ui="{
          root: 'max-h-96 overflow-y-auto overscroll-contain rounded-md px-2 py-1',
          description: 'text-xs font-medium text-highlighted',
        }"
        @update:open="close"
        @click.stop
        @click.right.stop
        @wheel.stop
      >
        <template #description>
          <ContextMenuPopupContent :coordinate :enabled="false" />
        </template>
      </UAlert>
    </template>
    <ResponsivePanel
      v-else-if="isVisible"
      :title="t('map.contextMenuPopup.title')"
      :closeLabel="t('map.contextMenuPopup.close')"
      :expandLabel="t('map.contextMenuPopup.expand')"
      :collapseLabel="t('map.contextMenuPopup.collapse')"
      :isVisible="isVisible"
      hasCloseButton
      @close="close"
    >
      <div class="p-4 pt-0 md:pt-4" data-testid="context-menu-drawer">
        <ContextMenuPopupContent :coordinate :enabled="isPositionAvailable" />
      </div>
    </ResponsivePanel>
  </div>
</template>
