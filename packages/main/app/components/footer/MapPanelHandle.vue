<script setup lang="ts">
import { useSwipe } from "@vueuse/core";

const emit = defineEmits<{ open: [] }>();

const handle = useTemplateRef<HTMLElement>("handle");

// Only a swipe opens the panel, so a missed tap on the bar below does not
useSwipe(handle, {
  onSwipeEnd: (_touchEvent, direction) => {
    if (direction === "up") {
      emit("open");
    }
  },
});
</script>

<template>
  <div
    ref="handle"
    aria-hidden="true"
    data-testid="map-panel-handle"
    class="absolute inset-x-0 bottom-(--ui-footer-height) z-10 flex h-6 touch-none items-center justify-center rounded-t-lg bg-default ring ring-default"
  >
    <span class="h-1.5 w-12 rounded-full bg-accented" />
  </div>
</template>
