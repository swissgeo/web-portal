<script setup lang="ts">
import type { ActionDispatcher } from "@swissgeo/shared/action-dispatcher";

import { usePositionStore } from "@swissgeo/map";
import { useI18n } from "vue-i18n";

import ToolBoxButton from "@/components/toolbox/toolboxButtons/ToolBoxButton.vue";

const dispatcher: ActionDispatcher = { name: "ZoomButtons.vue" };

const { t } = useI18n();

const positionStore = usePositionStore();

function increaseZoom() {
  positionStore.increaseZoom(dispatcher);
}

function decreaseZoom() {
  positionStore.decreaseZoom(dispatcher);
}
</script>

<template>
  <ToolBoxButton
    data-testid="zoom-in"
    :title="t('toolbox.zoom.zoomIn')"
    :is-disabled="!positionStore.canIncreaseZoom()"
    :is-active="false"
    iconName="Plus"
    icon-only
    class="text-accent p-3.5 hover:text-accent-hover dark:hover:text-accent-hover"
    @click="increaseZoom()"
  />
  <ToolBoxButton
    data-testid="zoom-out"
    :title="t('toolbox.zoom.zoomOut')"
    :is-disabled="!positionStore.canDecreaseZoom()"
    :is-active="false"
    iconName="Minus"
    icon-only
    class="text-accent p-3.5 hover:text-accent-hover dark:hover:text-accent-hover"
    @click="decreaseZoom()"
  />
</template>
