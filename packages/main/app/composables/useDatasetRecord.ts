import type { Dataset, DistributionCollection } from "@swissgeo/ogc";
import type { MaybeRefOrGetter } from "vue";

import { buildRecordUrl } from "@swissgeo/ogc";
import { toValue } from "vue";

export interface DatasetRecord {
  dataset: Dataset | null;
  distributionCollection: DistributionCollection | null;
  distributionError?: boolean;
}

export function useDatasetRecord(id: MaybeRefOrGetter<string | null>) {
  const catalogItemsUrl = useCatalogItemsUrl();
  const { locale } = useI18n();

  const asyncData = useAsyncData<DatasetRecord>(
    () => `dataset-record-${toValue(id)}-${locale.value}`,
    async () => {
      const resolvedId = toValue(id);
      if (!resolvedId) {
        return { dataset: null, distributionCollection: null };
      }

      const dataset = await $fetch<Dataset>(
        buildRecordUrl(catalogItemsUrl(resolvedId), locale.value),
      );

      const distributionsLink = dataset.links?.find(
        (l) => l.rel?.toLowerCase() === "distributions",
      );
      if (!distributionsLink?.href) {
        return { dataset, distributionCollection: null };
      }

      try {
        const distributionCollection = await $fetch<DistributionCollection>(
          buildRecordUrl(distributionsLink.href, locale.value),
        );

        return { dataset, distributionCollection };
      } catch {
        return {
          dataset,
          distributionCollection: null,
          distributionError: true,
        };
      }
    },
    { watch: [() => toValue(id), locale] },
  );

  const { data, status, error } = asyncData;
  const dataset = computed(() => data.value?.dataset ?? null);
  const distributionCollection = computed(
    () => data.value?.distributionCollection ?? null,
  );
  const distributionError = computed(
    () => data.value?.distributionError ?? false,
  );
  const isLoading = computed(() => status.value === "pending");

  return {
    dataset,
    distributionCollection,
    distributionError,
    isLoading,
    error,
    promise: asyncData,
  };
}
