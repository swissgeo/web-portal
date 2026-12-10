<script lang="ts" setup>
import { useDraggable } from "@vueuse/core";

import FeatureInfo from "@/components/featuresinfo/FeatureInfo.vue";

const { t } = useI18n();

const draggableContainer = useTemplateRef("container");
const dragHandle = useTemplateRef<HTMLDivElement>("dragHandle");

const { style } = useDraggable(draggableContainer, {
  // Start right of the map sidebar
  initialValue: { x: 400, y: 200 },
  handle: dragHandle,
  onStart: (_position, event) => {
    if ((event.target as HTMLElement).closest("button")) {
      return false;
    }
  },
});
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
      :close="{
        color: 'neutral',
        variant: 'ghost',
        size: 'md',
        square: true,
      }"
      :ui="{
        root: 'px-4 pt-4 pb-8',
        wrapper: 'gap-4',
        // The theme gives the close button no padding, which makes it hard to hit
        close: 'p-1.5',
        title: 'text-base font-semibold text-highlighted',
        description: 'mt-0 max-h-[40vh] overflow-y-auto opacity-100',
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
