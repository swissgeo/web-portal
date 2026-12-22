// Composable to handle search result selection
// Connects search results to map actions (center, zoom, add layers)
//
// Client only: the position store it instantiates holds class-based coordinate
// systems, which cannot go through the Nuxt SSR payload. Its caller therefore
// has to sit inside a <ClientOnly> boundary.

import type { Dataset } from "@swissgeo/ogc";
import type {
  ContentSearchResult,
  SearchResult,
  CoordinateSearchResult,
  LocationSearchResult,
  LayerSearchResult,
  FeatureSearchResult,
} from "@swissgeo/search";

import { useLayerStore, makeServerLayer } from "@swissgeo/layers";
import log from "@swissgeo/log";
import { usePositionStore } from "@swissgeo/map";
import { buildRecordUrl } from "@swissgeo/ogc";
import {
  SidebarType,
  useSearchStore,
  useSidebarStore,
} from "@swissgeo/skeleton";
import { joinURL } from "ufo";

export function useSearchSelection() {
  const runtimeConfig = useRuntimeConfig();
  const catalogItemsUrl = useCatalogItemsUrl();
  const toast = useToaster();
  const { locale, t } = useI18n();
  const positionStore = usePositionStore();
  const searchStore = useSearchStore();
  const layerStore = useLayerStore();
  const sidebarStore = useSidebarStore();
  const route = useRoute();
  const localePath = useLocalePath();
  const isDesktop = useIsDesktop();

  async function handleResultSelection(result: SearchResult) {
    if (result.resultType === "COORDINATE") {
      handleCoordinateSelection(result as CoordinateSearchResult);
    } else if (result.resultType === "LOCATION") {
      handleLocationSelection(result as LocationSearchResult);
    } else if (result.resultType === "FEATURE") {
      handleFeatureSelection(result as FeatureSearchResult);
    } else if (result.resultType === "LAYER") {
      await handleLayerSelection(result as LayerSearchResult);
    } else if (result.resultType === "CONTENT") {
      handleContentSelection(result as ContentSearchResult);
    }
  }

  // we zoom on the coordinate and mark it: the center alone would not tell the
  // user where the point exactly is
  function handleCoordinateSelection(result: CoordinateSearchResult) {
    const dispatcher = { name: "search-coordinate-selection" };
    positionStore.setCenter(result.coordinate, dispatcher);
    positionStore.setZoom(result.zoom, dispatcher);
    searchStore.setPinnedCoordinate(result.coordinate);
  }

  // The CMS is headless and this portal does not render its pages yet, so a
  // content result opens the published page in a new tab. The map is left
  // untouched, and so is the tab the user searched from.
  function handleContentSelection(result: ContentSearchResult) {
    if (!result.slug) {
      return;
    }

    const url = joinURL(
      runtimeConfig.public.cmsBaseUrl,
      result.locale || locale.value,
      result.slug,
    );
    window.open(url, "_blank", "noopener");
  }

  // a place or an address is pinned like a coordinate: the pin follows the map,
  // it never stays on a previous result
  function handleLocationSelection(result: LocationSearchResult) {
    if (!result.coordinate) {
      return;
    }

    positionStore.setCenter(result.coordinate, {
      name: "search-result-selection",
    });
    positionStore.setZoom(result.zoom, { name: "search-result-selection" });
    searchStore.setPinnedCoordinate(result.coordinate);
  }

  function handleFeatureSelection(result: FeatureSearchResult) {
    if (!result.coordinate) {
      return;
    }

    positionStore.setCenter(result.coordinate, {
      name: "search-feature-selection",
    });

    const featureZoom =
      result.zoom && result.zoom > 0 && result.zoom < 20 ? result.zoom : 10;
    positionStore.setZoom(featureZoom, { name: "search-feature-selection" });
    searchStore.setPinnedCoordinate(result.coordinate);
  }

  // Selecting a layer adds it to the map; the (i) button in the result entry
  // opens the dataset panel instead.
  async function handleLayerSelection(result: LayerSearchResult) {
    if (layerStore.layers.some((l) => l.humanId === result.layerId)) {
      closeLayerCatalog();
      await closeDatasetDetail();
      return;
    }

    try {
      const dataset = await $fetch<Dataset>(
        buildRecordUrl(catalogItemsUrl(result.layerId), locale.value),
      );
      layerStore.addLayer(await makeServerLayer(dataset));
      closeLayerCatalog();
      await closeDatasetDetail();
    } catch (e) {
      log.error(
        "Failed to add search result to map",
        e instanceof Error ? e : new Error(String(e)),
      );
      toast.add({ color: "error", title: t("dataset.addToMapError") });
    }
  }

  // The catalog hides the layer list. After a layer selection, the user must
  // see the selected layer in the layer list. Same as the close button of the
  // catalog: on mobile, the user goes back to the map.
  function closeLayerCatalog() {
    if (!sidebarStore.isGeocatalogTreeVisible) {
      return;
    }
    if (isDesktop.value) {
      sidebarStore.setSidebar(SidebarType.LAYER_CART);
    } else {
      sidebarStore.closeSidebar();
    }
  }

  // The DetailView covers the map. After a layer selection, the user must see
  // the selected layer on the map, so the map panel opens.
  async function closeDatasetDetail() {
    if (route.meta.datasetDetail !== true) {
      return;
    }
    sidebarStore.setSidebar(SidebarType.LAYER_CART);
    await navigateTo(localePath("/map"));
  }

  return {
    handleResultSelection,
  };
}
