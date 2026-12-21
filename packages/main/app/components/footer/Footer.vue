<script setup lang="ts">
import { Map, Layers3, Wrench } from "@lucide/vue";
import { OLMapScale, useMapStore } from "@swissgeo/map";
import { SidebarType, useSidebarStore } from "@swissgeo/skeleton";
const { olMap } = storeToRefs(useMapStore());
const sidebarStore = useSidebarStore();
const { t } = useI18n();
const isDesktop = useIsDesktop();
const localePath = useLocalePath();
const route = useRoute();
const isDatasetOpen = computed(() => route.meta.datasetDetail === true);
const isDatasetBackToCatalog = useDatasetBackToCatalog(() =>
  typeof route.params.id === "string" ? route.params.id : null,
);
// The highlighted entry of the bar. On an open dataset, it is where "back" goes.
const activeEntry = computed(() => {
  if (isDatasetOpen.value) {
    return isDatasetBackToCatalog.value ? "catalog" : "map";
  }
  if (sidebarStore.isGeocatalogTreeVisible) {
    return "catalog";
  }
  if (sidebarStore.currentSidebar === SidebarType.TOOLS) {
    return "tools";
  }
  if (sidebarStore.currentSidebar === SidebarType.CONTENT) {
    return null;
  }
  return "map";
});

// With "Karte" active and its panel closed, the panel handle stays visible
// above the bar, so the user sees where the layers and backgrounds are
const isMapPanelHandleShown = computed(
  () => !sidebarStore.currentSidebar && !isDatasetOpen.value,
);

function openMapPanel() {
  sidebarStore.setSidebar(SidebarType.LAYER_CART);
  // open the cart on the map page where the drawers show
  return navigateTo(localePath("/map"));
}

function variantOf(entry: "map" | "catalog" | "tools") {
  return activeEntry.value === entry
    ? ("solid-inverted" as const)
    : ("ghost-inverted" as const);
}

const mobileNavButtons = computed(() => [
  {
    icon: Map,
    label: t("footer.mobileNav.map"),
    "data-testid": "footer-nav-map",
    variant: variantOf("map"),
    onClick: () => {
      // sidebar store holds open mobile drawer.
      // If cart drawer is shown, close it. dataset pages hide cart
      // but keep it open in store, so it does not count as shown.
      if (sidebarStore.isLayerCartVisible && !isDatasetOpen.value) {
        sidebarStore.closeSidebar();
        return;
      }
      return openMapPanel();
    },
  },
  {
    icon: Layers3,
    label: t("footer.mobileNav.catalog"),
    "data-testid": "footer-nav-catalog",
    variant: variantOf("catalog"),
    onClick: () => {
      sidebarStore.setSidebar(SidebarType.GEOCATALOG_TREE);
      // Some routes hide the sidebar, so go to the map, where the catalog always shows.
      return navigateTo(localePath("/map"));
    },
  },
  {
    icon: Wrench,
    label: t("footer.mobileNav.tools"),
    "data-testid": "footer-nav-tools",
    variant: variantOf("tools"),
    onClick: () => {
      if (sidebarStore.currentSidebar === SidebarType.TOOLS) {
        sidebarStore.closeSidebar();
        return;
      }
      sidebarStore.setSidebar(SidebarType.TOOLS);
      // The tools act on the map, so they only show there.
      return navigateTo(localePath("/map"));
    },
  },
]);

const wrapperClasses = computed(() => {
  return isDesktop.value
    ? "text-accent absolute bottom-0 left-(--sidebar-width) right-0 z-50 flex min-h-8 items-center justify-between bg-muted px-1 text-tiny leading-small-text font-medium"
    : "text-accent absolute bottom-0 left-0 z-50 flex h-(--ui-footer-height) w-full items-center justify-center gap-2 overflow-hidden bg-primary-50 dark:bg-primary-800 px-1";
});
</script>

<template>
  <template v-if="isDesktop">
    <div :class="wrapperClasses">
      <ClientOnly>
        <FooterMapInfos />
      </ClientOnly>
      <FooterLinks />
    </div>
  </template>
  <template v-else>
    <ClientOnly>
      <FooterMapPanelHandle v-if="isMapPanelHandleShown" @open="openMapPanel" />
      <div class="absolute bottom-24 left-4 z-10">
        <UDrawer
          :handle="false"
          handle-only
          :overlay="false"
          inset
          close
          portal="#main"
          :ui="{
            content: 'bottom-(--ui-footer-height) inset-x-0 z-20 rounded-none',
            title: 'text-base font-semibold',
          }"
          :title="t('footer.mobileNav.mapInfo')"
        >
          <UButton
            :label="t('footer.mobileNav.mapInfo')"
            data-testid="footer-map-info"
            color="neutral"
            variant="subtle"
            trailing-icon="i-lucide-chevron-down"
          />

          <template #body>
            <FooterLinks mobile />
          </template>
        </UDrawer>
        <OLMapScale
          v-if="olMap"
          :olMap="olMap"
          :minWidth="120"
          class="footerMapScale mt-2 w-fit rounded-md bg-default p-1"
        />
      </div>
    </ClientOnly>
    <div :class="wrapperClasses" data-testid="footer-mobile-nav">
      <UButton
        v-for="btn in mobileNavButtons"
        :key="btn.label"
        v-bind="btn"
        color="primary"
        class="h-14 w-28 transition-none"
        :ui="{
          base: 'flex flex-col justify-center gap-1 px-0 py-0',
          label: 'text-center text-tiny whitespace-normal!',
        }"
      />
    </div>
  </template>
</template>

<style scoped>
.footerMapScale {
  position: initial;
}
</style>
