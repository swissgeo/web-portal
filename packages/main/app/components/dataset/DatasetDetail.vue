<script lang="ts" setup>
import type { TabsItem } from "@nuxt/ui";
import type {
  Dataset,
  DistributionCollection,
  Distribution,
  Link,
} from "@swissgeo/ogc";
import type { DatasetTab } from "~/utils/datasetTab";

import ErrorPill from "~/components/ErrorPill.vue";
import { DEFAULT_DATASET_TAB } from "~/utils/datasetTab";
import { determineFormat } from "~/utils/determineFormat";
import { resolveWebUrl } from "~/utils/resolveWebUrl";
import { computed } from "vue";
import { useI18n } from "vue-i18n";

import DatasetContact from "./DatasetContact.vue";
import DatasetDescription from "./DatasetDescription.vue";
import DatasetLegend from "./DatasetLegend.vue";
import DatasetLinkList from "./DatasetLinkList.vue";
import DatasetServiceList from "./DatasetServiceList.vue";

const GEOCAT_HOSTNAMES = ["geocat.ch", "www.geocat.ch"];

const props = defineProps<{
  dataset: Dataset;
  distributionCollection: DistributionCollection | null;
  distributionError?: boolean;
}>();

// The parent keeps the open tab, because a language switch unmounts this component.
const tab = defineModel<DatasetTab>("tab", { default: DEFAULT_DATASET_TAB });

const { t } = useI18n();
// The tab values must match DATASET_TABS, because the URL selects the tab.
const tabs = computed<(TabsItem & { value: DatasetTab })[]>(() => [
  {
    label: t("dataset.overview"),
    value: "overview",
    slot: "overview",
  },
  { label: t("layers.legend.title"), value: "legend", slot: "legend" },
  {
    label: t("dataset.dataAccess"),
    value: "data-access",
    slot: "data-access",
  },
  {
    label: t("dataset.metadata"),
    value: "metadata",
    slot: "metadata",
  },
]);

const contacts = computed(() =>
  (props.dataset.properties.contacts ?? []).filter(
    (contact) =>
      contact.roles?.includes("pointOfContact") &&
      (contact.organization?.trim() || contact.country?.trim()),
  ),
);

const metadataLinks = computed<Link[]>(() => {
  return (props.dataset.links ?? []).filter((link) => {
    const href = resolveWebUrl(link.href);
    if (!href) {
      return false;
    }
    const { hostname } = new URL(href);
    return GEOCAT_HOSTNAMES.includes(hostname);
  });
});

const serviceDistributions = computed<Distribution[]>(() => {
  if (!props.distributionCollection?.features) {
    return [];
  }
  return props.distributionCollection.features.filter((distribution) => {
    return (
      distribution.properties.metaInformation !== true &&
      determineFormat(distribution) !== null
    );
  });
});
</script>

<template>
  <UTabs
    :key="dataset.id"
    v-model="tab"
    :items="tabs"
    variant="link"
    color="neutral"
    :unmount-on-hide="false"
    :ui="{
      // The list clips its border area, so an inset shadow draws the bottom line. The active indicator then covers the line.
      // Figma shows no scrollbar below the tabs. The cut-off last tab shows that the list scrolls.
      list: 'mx-4 w-auto shrink-0 self-stretch overflow-x-auto overflow-y-hidden border-b-0 p-0 shadow-[inset_0_-1px_0_var(--ui-border-accented)] [scrollbar-width:none] lg:mx-8',
      // Only the tab content scrolls, so the scrollbar starts below the header and the tab list.
      content:
        'scroll-fade min-h-0 flex-1 overflow-y-auto overscroll-y-contain px-4 pb-4 [scrollbar-gutter:stable] lg:px-8 lg:pb-8',
      trigger:
        'shrink-0 grow-0 px-2 pt-1 pb-2 first-of-type:pl-0 lg:first-of-type:pl-2 leading-small-text data-[state=active]:text-petrol-900 data-[state=inactive]:text-primary dark:data-[state=active]:text-petrol-50',
      indicator: 'bottom-0 bg-petrol-900 dark:bg-petrol-50',
    }"
    class="@container min-h-0 w-full flex-1 gap-4 lg:gap-8"
  >
    <template #overview>
      <div
        v-if="dataset.properties.description || contacts.length"
        class="flex flex-col gap-8"
      >
        <section
          v-if="dataset.properties.description"
          class="max-w-[37.3125rem]"
        >
          <h3
            class="mb-4 text-base leading-normal font-semibold text-highlighted"
          >
            {{ t("dataset.abstract") }}
          </h3>
          <DatasetDescription
            :key="dataset.id"
            :description="dataset.properties.description"
          />
        </section>

        <section
          v-if="contacts.length"
          class="border-y border-default py-2 pl-2"
          data-testid="dataset-contacts"
        >
          <h3
            class="mb-space-2xs text-xs font-medium tracking-wide text-dimmed uppercase"
          >
            {{ t("dataset.contact") }}
          </h3>
          <ul class="flex flex-col gap-space-s">
            <li v-for="(contact, i) in contacts" :key="i">
              <DatasetContact :contact="contact" />
            </li>
          </ul>
        </section>
      </div>
    </template>

    <template #legend>
      <section>
        <h3 class="mb-4 text-lg font-semibold text-highlighted lg:text-xl">
          {{ t("layers.legend.title") }}
        </h3>
        <ErrorPill v-if="distributionError">
          {{ t("dataset.legendError") }}
        </ErrorPill>
        <DatasetLegend
          v-else
          :dataset="dataset"
          :distribution-collection="distributionCollection"
        />
      </section>
    </template>

    <template #data-access>
      <section v-if="distributionError || serviceDistributions.length">
        <h3
          class="mb-4 text-lg font-semibold text-highlighted lg:mb-8 lg:text-xl"
        >
          {{ t("dataset.dataAccess") }}
        </h3>
        <ErrorPill v-if="distributionError">
          {{ t("error.generic") }}
        </ErrorPill>
        <DatasetServiceList v-else :distributions="serviceDistributions" />
      </section>
    </template>

    <template #metadata>
      <section v-if="metadataLinks.length">
        <h3
          class="mb-4 text-lg font-semibold text-highlighted lg:mb-8 lg:text-xl"
        >
          {{ t("dataset.metadata") }}
        </h3>
        <DatasetLinkList
          :links="metadataLinks"
          :label="t('dataset.viewGeocat')"
          :tooltip="t('dataset.openService')"
        />
      </section>
    </template>
  </UTabs>
</template>
