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
      :ui="{
        root: 'px-4 pt-4 pb-8',
        wrapper: 'gap-4',
        title: 'text-base font-semibold text-highlighted',
        description: 'mt-0 max-h-[40vh] overflow-y-auto opacity-100',
      }"
    >
      <template #title>
        <div
          ref="dragHandle"
          class="flex cursor-grab items-center justify-between border-b border-default pb-4 select-none active:cursor-grabbing"
          data-testid="feature-info-popover-header"
        >
          <span>{{ t("featureInfo.popupTitle") }}</span>
          <UButton
            icon="i-lucide-x"
            color="neutral"
            variant="ghost"
            square
            size="xs"
            data-testid="feature-info-popover-close"
            @click="emit('close')"
          />
        </div>
      </template>
      <template #description>
        <FeatureInfo />
      </template>
    </UAlert>
  </div>
</template>
