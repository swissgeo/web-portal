import type { DatasetLayer, LayerInfo } from "@swissgeo/layers";
import type { Dataset, Link } from "@swissgeo/ogc";

import { getInfoFromDataset } from "@swissgeo/layers";
import log, { LogPreDefinedColor } from "@swissgeo/log";
import { buildRecordUrl } from "@swissgeo/ogc";

/**
 * Loads the dataset of a layer again when the UI language is not the language
 * of the dataset in the store
 * @param layer
 * @param updateDatasetCallback
 * @param updateLayerInfoCallback
 */
export default function useDatasetLocaleRefresh(
  layer: Pick<DatasetLayer, "data" | "uuid" | "humanId">,
  updateDatasetCallback: (layerUuid: string, dataset: Dataset) => void,
  updateLayerInfoCallback: (layerUuid: string, info: LayerInfo) => void,
) {
  const { locale } = useI18n();

  const selfLink = layer.data.links?.find((link: Link) => link.rel === "self");

  if (!selfLink?.href) {
    throw new Error(
      `Dataset "${layer.humanId}" has no "self" link; cannot refresh on locale change`,
    );
  }

  const selfHref = selfLink.href;
  const requestUrl = useRequestURL();
  // The store holds the record in one language. Load it again only when the
  // UI language is different, so a new layer does not load its record twice.
  const newUrlString = computed((): string | null => {
    if (layer.data.properties.language?.code === locale.value) {
      return null;
    }
    return buildRecordUrl(
      new URL(selfHref, requestUrl.href).href,
      locale.value,
    );
  });

  watch(
    newUrlString,
    async (url, _oldUrl, onCleanup) => {
      if (!url) {
        return;
      }
      // A new language cancels the request for the old language.
      const controller = new AbortController();
      onCleanup(() => controller.abort());
      try {
        const dataset = await $fetch<Dataset>(url, {
          signal: controller.signal,
        });
        const info = await getInfoFromDataset(dataset);
        if (controller.signal.aborted) {
          return;
        }
        log.debug({
          title: "DatasetLayer",
          titleColor: LogPreDefinedColor.Red,
          messages: ["Refreshing the dataset for", layer.humanId],
        });

        updateDatasetCallback(layer.uuid, dataset);
        updateLayerInfoCallback(layer.uuid, info);
      } catch (error) {
        if (controller.signal.aborted) {
          return;
        }
        log.error(
          `Could not refresh the dataset "${layer.humanId}": ${String(error)}`,
        );
      }
    },
    { immediate: true },
  );

  return {
    // mostly used for testing
    newUrlString,
  };
}
