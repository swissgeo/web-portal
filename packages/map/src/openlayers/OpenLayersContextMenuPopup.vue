<script setup lang="ts">
import type { Map as OlMap } from "ol";
import type { Ref } from "vue";

import Overlay from "ol/Overlay";
import { inject, onMounted, onUnmounted, ref, watch } from "vue";

import { useOlMapContextMenu } from "../composables/useOlMapContextMenu.composable";

// Lucide MapPin at size-14 has its tip 53px below its top edge.
const PIN_TIP_OFFSET_PX = 53;

const olMap = inject<Ref<OlMap | undefined>>("olMap");
const { isVisible, coordinate, close } = useOlMapContextMenu();

const popupEl = ref<HTMLDivElement>();
let overlay: Overlay | null = null;

function setupOverlay() {
  overlay = new Overlay({
    element: popupEl.value,
    positioning: "top-center",
    offset: [0, -PIN_TIP_OFFSET_PX],
    stopEvent: true,
    // A tap near the edge of a phone screen would put the popup off screen
    autoPan: { margin: 16 },
  });
  // The watch is intentionally nested here so it only runs once the overlay instance exists.
  watch(
    () => olMap?.value,
    (map) => {
      if (map) {
        map.addOverlay(overlay);
        const overlayContainer = popupEl.value?.parentElement;
        if (overlayContainer) {
          overlayContainer.style.pointerEvents = "none";
        }
      }
    },
    { immediate: true },
  );
}

onMounted(() => {
  setupOverlay();
});

watch([isVisible, coordinate], ([visible, coord]) => {
  if (visible && coord) {
    overlay?.setPosition(coord);
  } else {
    overlay?.setPosition(undefined);
  }
});

onUnmounted(() => olMap?.value?.removeOverlay(overlay));
</script>

<template>
  <div ref="popupEl" class="pointer-events-none max-w-[calc(100vw-2rem)]">
    <slot :coordinate="coordinate" :is-visible="isVisible" :close="close" />
  </div>
</template>
