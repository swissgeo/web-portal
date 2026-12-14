<script setup lang="ts">
import type { NavigationMenuItem } from "@nuxt/ui";

import { LogoPic } from "@swissgeo/skeleton";
import { isEqual } from "es-toolkit";

const { displaySearchBar = true } = defineProps<{
  displaySearchBar?: boolean;
}>();

const colorMode = useColorMode();
const { t } = useI18n();
const route = useRoute();
const routeBaseName = useRouteBaseName();
const localePath = useLocalePath();
const menuOpen = ref(false);

// Language changes translate the open menu without closing it.
watch(
  () => ({
    name: routeBaseName(route) ?? route.path,
    params: route.params,
    query: route.query,
    hash: route.hash,
  }),
  (destination, previous) => {
    if (!isEqual(destination, previous)) {
      menuOpen.value = false;
    }
  },
);

const items = computed<NavigationMenuItem[]>(() => [
  {
    label: t("topbar.home"),
    active: routeBaseName(route) === "index",
    to: { path: localePath("/") },
  },
  {
    label: t("topbar.map"),
    // The DetailView opens on top of the map, so the map entry stays active
    active: routeBaseName(route) === "map" || route.meta.datasetDetail === true,
    to: { path: localePath("/map") },
  },
]);
</script>

<template>
  <!-- UHeader switches to its mobile layout below lg. z-100 keeps it above
       the dataset panel and the sidebar, so their shadows fall below it. -->
  <UHeader
    v-model:open="menuOpen"
    :auto-close="false"
    :ui="{
      root: 'border-b-0 z-100',
      container:
        'max-w-full gap-1.5 lg:gap-10 bg-primary-50 dark:bg-primary-800',
      left: 'justify-between gap-10 grow lg:flex-initial lg:min-w-0',
    }"
    :toggle="{
      class: 'text-nav-brand',
    }"
    toggle-side="right"
  >
    <template #left>
      <ClientOnly>
        <NuxtLink
          :to="{ path: localePath('/') }"
          :aria-label="t('topbar.home')"
          class="shrink-0"
          data-testid="topbar-logo-link"
        >
          <LogoPic :darkMode="colorMode.value === 'dark'" class="pr-5" />
        </NuxtLink>
        <template #fallback>
          <div class="h-8 w-32.75 shrink-0" />
        </template>
      </ClientOnly>
      <!-- the search drives the map, so it cannot be server rendered; the
           fallback holds the field's place to avoid a layout shift -->
      <ClientOnly v-if="displaySearchBar">
        <TopbarSearch />
        <template #fallback>
          <div class="h-8 w-119.25 min-w-0 grow" />
        </template>
      </ClientOnly>
    </template>

    <UNavigationMenu
      :items="items"
      content-orientation="vertical"
      :ui="{
        content: 'w-fit',
        list: 'gap-1.5',
        link: 'leading-small-text text-nav-brand hover:before:bg-nav-brand-shade hover:text-nav-brand-hover data-active:before:bg-primary-900 dark:data-active:before:bg-primary-100 data-active:text-nav-brand-inverted',
      }"
    />

    <template #right>
      <div class="hidden items-center gap-1.5 lg:flex">
        <TopbarLanguageSwitcherButton size="md" />
        <TopbarColorModeButton size="lg" />
      </div>
    </template>

    <!-- the open menu shows a title row instead of the logo and the search -->
    <template #content="{ close }">
      <div
        class="flex h-(--ui-header-height) shrink-0 items-center justify-between border-b border-default px-4"
      >
        <p class="text-lg font-semibold text-highlighted">
          {{ t("topbar.menu") }}
        </p>
        <UButton
          icon="i-lucide-x"
          color="neutral"
          variant="ghost"
          :aria-label="t('topbar.closeMenu')"
          data-testid="topbar-menu-close"
          @click="close"
        />
      </div>
      <div class="overflow-y-auto py-6">
        <UNavigationMenu
          :items="items"
          orientation="vertical"
          class="px-4"
          :ui="{
            item: 'mb-4',
            link: 'text-lg text-accent data-active:before:bg-accent-100 dark:data-active:before:bg-accent-800 data-active:text-accent-active',
          }"
        />
        <div class="flex items-center gap-4 border-y border-default px-4 py-8">
          <div class="min-w-0 flex-1">
            <TopbarLanguageSwitcherButton size="xl" />
          </div>
          <div class="min-w-0 flex-1">
            <TopbarColorModeButton size="xl" class="w-fit" />
          </div>
        </div>
      </div>
    </template>
  </UHeader>
</template>
