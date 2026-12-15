<script setup lang="ts">
import type { MapClickEvent } from "@/types";

import { useMapClickEvent } from "@/composables/useMapClickEvent.composable";

const { canSelectFeatures = true } = defineProps<{
  /** Whether a click selects features, the cursor shows it. */
  canSelectFeatures?: boolean;
}>();
const emit = defineEmits<{
  "map-click": [event: MapClickEvent];
}>();
useMapClickEvent(
  (event) => emit("map-click", event),
  () => canSelectFeatures,
);
</script>
<template>
  <div />
</template>
