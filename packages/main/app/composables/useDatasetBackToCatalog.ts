import { useLayerStore } from "@swissgeo/layers";
import { useSidebarStore } from "@swissgeo/skeleton";

/**
 * Tells if "back" on the open dataset goes to the data catalog (true) or to
 * the map (false). The dataset page and the mobile bar use it, so the active
 * bar entry is the target of "back".
 */
export function useDatasetBackToCatalog(id: MaybeRefOrGetter<string | null>) {
  const sidebarStore = useSidebarStore();
  const layerStore = useLayerStore();

  // Uses the route id, which is known before the dataset record loads
  const isDatasetOnMap = computed(() =>
    layerStore.layers.some((layer) => layer.humanId === toValue(id)),
  );

  return computed(() => {
    // Opened from a panel: back returns to that panel
    if (sidebarStore.isSidebarOpen) {
      return sidebarStore.isGeocatalogTreeVisible;
    }
    // Opened by a link: back goes to the map when the dataset is on it,
    // otherwise to the catalog, so the user can find more data
    return !isDatasetOnMap.value;
  });
}
