<script setup lang="ts">
import { SidebarType, useSidebarStore } from "@swissgeo/skeleton";
import { createReusableTemplate } from "@vueuse/core";

import ImportPanel from "@/components/sidebar/import/ImportPanel.vue";
import ResponsivePanel from "@/components/sidebar/ResponsivePanel.vue";
import Drawing from "@/components/toolbox/drawing/drawing.vue";
import ToolboxShare from "@/components/toolbox/share/Share.vue";
import { useToolboxStore } from "@/stores/toolbox";

const toolboxStore = useToolboxStore();
const { t } = useI18n();

const [RegisterTemplate, ReuseTemplate] = createReusableTemplate();
const isDesktop = useIsDesktop();
const sidebarStore = useSidebarStore();

// The import opens from the mobile tools drawer only, desktop has it in the sidebar
const isImportShown = computed(
  () => !isDesktop.value && toolboxStore.isPanelActive("import"),
);
watch(isDesktop, (desktop) => {
  if (desktop && toolboxStore.isPanelActive("import")) {
    toolboxStore.closeDetailPanel();
  }
});

function backToTools() {
  toolboxStore.closeDetailPanel();
  sidebarStore.setSidebar(SidebarType.TOOLS);
}
</script>

<template>
  <RegisterTemplate>
    <ToolboxShare v-if="toolboxStore.isPanelActive('share')" />
    <Drawing v-if="toolboxStore.isPanelActive('drawing')" />
  </RegisterTemplate>

  <div
    v-if="
      toolboxStore.activeDetailPanel &&
      isDesktop &&
      !toolboxStore.isPanelActive('import')
    "
    class="absolute top-0 right-24 w-96"
    :class="
      toolboxStore.isPanelActive('drawing') ? 'flex max-h-full flex-col' : ''
    "
  >
    <ReuseTemplate />
  </div>

  <ImportPanel
    v-if="isImportShown"
    inDrawer
    @close="toolboxStore.closeDetailPanel()"
    @back="backToTools"
  />
  <ResponsivePanel
    v-else-if="toolboxStore.activeDetailPanel && !isDesktop"
    :title="t(`toolbox.${toolboxStore.activeDetailPanel}.title`)"
    :closeLabel="t('toolbox.mobileDrawer.close')"
    :expandLabel="t('toolbox.mobileDrawer.expand')"
    :collapseLabel="t('toolbox.mobileDrawer.collapse')"
    :hasHeader="false"
    :hasOwnScroller="toolboxStore.isPanelActive('drawing')"
    @close="toolboxStore.closeDetailPanel()"
  >
    <ReuseTemplate />
  </ResponsivePanel>
</template>
