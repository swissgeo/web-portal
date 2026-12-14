<script lang="ts" setup>
import { useDraggable } from "@vueuse/core";

import FeatureInfo from "@/components/featuresinfo/FeatureInfo.vue";

const { t } = useI18n();

const draggableContainer = useTemplateRef("container");
const dragHandle = useTemplateRef<HTMLDivElement>("dragHandle");

const { style, y } = useDraggable(draggableContainer, {
  // Start right of the map sidebar
  initialValue: { x: 400, y: 200 },
  handle: dragHandle,
  onStart: (_position, event) => {
    if ((event.target as HTMLElement).closest("button")) {
      return false;
    }
  },
});
// The panel grows down to a gap above the footer, then its content scrolls.
// The minimum keeps the header visible when the panel is dragged low.
const maxHeight = computed(
  () =>
    `max(12rem, calc(100dvh - ${y.value}px - var(--ui-footer-height) - 1rem))`,
);
const emit = defineEmits<{
  close: [];
}>();
</script>
<template>
  <div
    ref="container"
    class="fixed z-50"
    :style="style"
    data-testid="feature-info-popover"
  >
    <UAlert
      color="neutral"
      variant="outline"
      class="w-110"
      :style="{ maxHeight }"
      :close="{
        color: 'neutral',
        variant: 'ghost',
        size: 'md',
        square: true,
      }"
      :ui="{
        root: 'px-4 pt-4 pb-8',
        wrapper: 'min-h-0 gap-4 self-stretch',
        // The theme gives the close button no padding, which makes it hard to hit
        close: 'p-1.5',
        title: 'text-base font-semibold text-highlighted',
        description:
          'mt-0 min-h-0 overflow-x-hidden overflow-y-auto wrap-anywhere opacity-100',
      }"
      @update:open="emit('close')"
    >
      <template #title>
        <div
          ref="dragHandle"
          class="cursor-grab border-b border-default pb-4 select-none active:cursor-grabbing"
          data-testid="feature-info-popover-header"
        >
          {{ t("featureInfo.popupTitle") }}
        </div>
      </template>
      <template #description>
        <FeatureInfo />
      </template>
    </UAlert>
  </div>
</template>
