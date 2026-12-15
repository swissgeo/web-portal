<script lang="ts" setup>
import type { NuxtError } from "#app";
import type { DatasetTab } from "~/utils/datasetTab";

import { SidebarType, useSidebarStore } from "@swissgeo/skeleton";
import DatasetPanel from "~/components/sidebar/DatasetPanel.vue";
import { DEFAULT_DATASET_TAB, isDatasetTab } from "~/utils/datasetTab";

definePageMeta({
  path: "/dataset/:id",
  datasetDetail: true,
  key: (route) => {
    const { id } = route.params;
    return typeof id === "string" ? id : "dataset";
  },
});

const sidebarStore = useSidebarStore();

const route = useRoute();
const router = useRouter();
const localePath = useLocalePath();
const requestUrl = useRequestURL();

// The URL holds the open tab, so a link can open any tab of the dataset.
// An unknown value shows the default tab.
const tab = computed<DatasetTab>({
  get: () => {
    const value = route.query.tab;
    return isDatasetTab(value) ? value : DEFAULT_DATASET_TAB;
  },
  set: (value) => {
    // A tab change replaces the history entry, so Back leaves the dataset.
    void router.replace({
      query: {
        ...route.query,
        tab: value === DEFAULT_DATASET_TAB ? undefined : value,
      },
    });
  },
});

// The copied link opens the same tab. Other query parameters stay out of it.
const detailUrl = computed(() => {
  const url = new URL(route.path, requestUrl.origin);
  if (tab.value !== DEFAULT_DATASET_TAB) {
    url.searchParams.set("tab", tab.value);
  }
  return url.href;
});

const id = computed(() => {
  const value = route.params.id;
  return typeof value === "string" ? value : null;
});

const {
  dataset,
  distributionCollection,
  distributionError,
  isLoading,
  error,
  promise,
} = useDatasetRecord(id);

function maybeShowError(e: NuxtError | undefined) {
  if (!e) {
    return;
  }
  showError({ status: e.status ?? 404, message: "dataset", fatal: true });
}

// Server prefetch hooks run in parallel. Wait for the dataset request before
// checking its error so the server can return the correct HTTP status.
onServerPrefetch(async () => {
  await promise;
  maybeShowError(error.value);
});

// On client navigation:
// error.value starts null and is set after fetch
// watch picks it up as soon as it resolves.
watch(error, maybeShowError);

useSeoMeta({
  title: () => dataset.value?.properties.title,
  description: () => dataset.value?.properties.description,
});

const isBackToCatalog = useDatasetBackToCatalog(id);

function backToMap() {
  return navigateTo(localePath("/map"));
}

function goBack() {
  if (isBackToCatalog.value) {
    sidebarStore.setSidebar(SidebarType.GEOCATALOG_TREE);
  }
  return backToMap();
}
</script>

<template>
  <!-- UDrawer does not support SSR in the installed version. -->
  <ClientOnly>
    <DatasetPanel
      v-model:tab="tab"
      :detail-url="detailUrl"
      :dataset="dataset"
      :distribution-collection="distributionCollection"
      :distribution-error="distributionError"
      :is-loading="isLoading"
      :error="error"
      :back-to-catalog="isBackToCatalog"
      @back="goBack"
      @close="backToMap"
    />
  </ClientOnly>
</template>
