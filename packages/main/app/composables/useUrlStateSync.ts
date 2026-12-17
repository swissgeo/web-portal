/**
 * PoC: shareable map URLs.
 *
 *   /<locale>/map?state=<snapshotId>#map=<zoom>/<lat>/<lng>
 *
 * - `state` is the id of a snapshot (stored by the share service) of
 *   everything except the viewport. Absent = the default app state.
 * - The hash holds the viewport. It is only ever updated with replaceState.
 * - Non-viewport changes are auto-saved (debounced) and written to the URL:
 *   pushState for discrete changes (add/remove/reorder/toggle layer,
 *   background, time, ...), replaceState for continuous ones (opacity).
 * - Back/Forward (popstate) re-reads the URL and applies state + viewport.
 */
import type {
  AppState,
  DrawingLayerState,
  LayerState,
} from "@swissgeo/statesharing";

import { WGS84 } from "@swissgeo/coordinates";
import { useLayerStore } from "@swissgeo/layers";
import log, { LogPreDefinedColor } from "@swissgeo/log";
import { useMap, usePositionStore } from "@swissgeo/map";
import { URL_PARAM_STATE } from "@swissgeo/shared";
import { APP_STATE_CONFIG_VERSION } from "@swissgeo/statesharing";
import { useDebounceFn } from "@vueuse/core";
import { fetchStateFromStateId } from "~/utils/fetchStateFromStateId";
import { postStateToStateId } from "~/utils/postStateToStateId";
import proj4 from "proj4";

import { AVAILABLE_BACKGROUNDS } from "@/components/sidebar/backgroundSelector/constants";

import {
  isDrawingLayerState,
  layersToStateConfig,
  layerToStateConfig,
  useStateConfig,
} from "./useStateConfig";

const SAVE_DEBOUNCE_MS = 1000;
const VIEWPORT_DEBOUNCE_MS = 250;
const SETTLE_TIMEOUT_MS = 15_000;
const HASH_PREFIX = "#map=";

type Viewport = { zoom: number; lat: number; lng: number };
type LayerEntry = LayerState | DrawingLayerState;
/** Everything but the viewport, with default values stripped */
type Snapshot = Pick<AppState, "layers" | "bg_layer">;
/** `snapshot === null` means "the app is in its default state" */
type Entry = { key: string; snapshot: Snapshot | null };
type HistoryMode = "push" | "replace";

const DEFAULT_KEY = "<default>";
const UNSETTLED = Symbol("unsettled");

function logDebug(...messages: unknown[]) {
  log.debug({
    title: "useUrlStateSync",
    titleColor: LogPreDefinedColor.Violet,
    messages,
  });
}

// ---------------------------------------------------------------------------
// Canonical serialization
// ---------------------------------------------------------------------------

function sortKeysDeep(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortKeysDeep);
  }
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return Object.fromEntries(
      Object.keys(record)
        .sort()
        .filter((key) => record[key] !== undefined)
        .map((key) => [key, sortKeysDeep(record[key])]),
    );
  }
  return value;
}

function canonicalJson(value: unknown): string {
  return JSON.stringify(sortKeysDeep(value));
}

function stripLayerDefaults<T extends LayerEntry>(layer: T): T {
  const out: Record<string, unknown> = { ...layer };
  if (
    out.isVisible === true ||
    out.isVisible === null ||
    out.isVisible === undefined
  ) {
    delete out.isVisible;
  }
  if (typeof out.opacity === "number") {
    out.opacity = Math.round(out.opacity * 100) / 100;
  }
  if (out.opacity === 1 || out.opacity === null || out.opacity === undefined) {
    delete out.opacity;
  }
  // never put drawing admin rights in an always-visible, shareable URL
  delete out.adminId;
  if (!out.selectedDistributionId) {
    delete out.selectedDistributionId;
  }
  if (!Array.isArray(out.features) || out.features.length === 0) {
    delete out.features;
  }
  const dimensions = out.dimensions as LayerState["dimensions"] | undefined;
  if (!dimensions?.time?.currentValue) {
    delete out.dimensions;
  }
  return out as T;
}

function normalizeSnapshot(state: Partial<AppState>): Snapshot {
  const snapshot: Snapshot = {
    bg_layer: state.bg_layer ? stripLayerDefaults(state.bg_layer) : null,
  };
  const layers = (state.layers ?? []).map(stripLayerDefaults);
  if (layers.length > 0) {
    snapshot.layers = layers;
  }
  return snapshot;
}

function entryFor(snapshot: Snapshot | null): Entry {
  return {
    key: snapshot ? canonicalJson(snapshot) : DEFAULT_KEY,
    snapshot,
  };
}

/** Same as the key, but ignoring the given (continuous) properties */
function structureKey(
  entry: Entry,
  ignored: Array<"opacity" | "isVisible">,
): string {
  if (!entry.snapshot) {
    return DEFAULT_KEY;
  }
  const strip = (layer: LayerEntry | null | undefined) => {
    if (!layer) {
      return layer;
    }
    const copy: Record<string, unknown> = { ...layer };
    ignored.forEach((prop) => delete copy[prop]);
    return copy;
  };
  return canonicalJson({
    bg_layer: strip(entry.snapshot.bg_layer),
    layers: entry.snapshot.layers?.map(strip),
  });
}

// ---------------------------------------------------------------------------
// URL helpers
// ---------------------------------------------------------------------------

function parseHash(hash: string): Viewport | null {
  const match = /^#map=(-?[\d.]+)\/(-?[\d.]+)\/(-?[\d.]+)$/.exec(hash);
  if (!match) {
    return null;
  }
  const [zoom, lat, lng] = match.slice(1).map(Number) as [
    number,
    number,
    number,
  ];
  if ([zoom, lat, lng].some((n) => !Number.isFinite(n))) {
    return null;
  }
  return { zoom, lat, lng };
}

function formatHash(viewport: Viewport): string {
  return `${HASH_PREFIX}${viewport.zoom.toFixed(2)}/${viewport.lat.toFixed(5)}/${viewport.lng.toFixed(5)}`;
}

function readUrl(): { id: string | null; viewport: Viewport | null } {
  const url = new URL(window.location.href);
  return {
    id: url.searchParams.get(URL_PARAM_STATE) || null,
    viewport: parseHash(url.hash),
  };
}

/**
 * replaceState without breaking vue-router: it re-writes the current entry
 * from `history.state.current` before every push, so keep it in sync
 */
function replaceUrlKeepingRouterState(url: URL) {
  history.replaceState(
    { ...history.state, current: url.pathname + url.search + url.hash },
    "",
    url.href,
  );
}

function isMapPath(path: string): boolean {
  return /^\/[a-z]{2}\/map(\/|$)/.test(path);
}

// ---------------------------------------------------------------------------
// Module-level state: survives leaving and coming back to the map page
// ---------------------------------------------------------------------------

let initialized = false;
/** id of the snapshot currently reflected by the URL (null = defaults) */
let currentId: string | null = null;
const idByKey = new Map<string, string>();
const snapshotById = new Map<string, Snapshot>();

export function useUrlStateSync() {
  if (import.meta.server) {
    return;
  }
  const router = useRouter();
  const layerStore = useLayerStore();
  const mapViewStore = useMapViewStore();
  const positionStore = usePositionStore();
  const { olMap } = useMap();
  const { importState } = useStateConfig();
  const catalogItemsUrl = useCatalogItemsUrl();
  const toaster = useToaster();
  const { $i18n } = useNuxtApp();

  // -------------------------------------------------------------------------
  // Current (non-viewport) state, as a canonical snapshot
  // -------------------------------------------------------------------------

  const currentEntry = computed<Entry | typeof UNSETTLED>(() => {
    const background = layerStore.backgroundLayer;
    const mapLayers = mapViewStore.mapLayers;

    // the background selector has not picked the default background yet
    if (background === undefined) {
      return UNSETTLED;
    }
    // sources are still being converted into map layers: intermediate
    // states must never end up in a snapshot (or in the history)
    const expectedMapLayers = layerStore.layers.length + (background ? 1 : 0);
    if (
      mapLayers.length !== expectedMapLayers ||
      layerStore.isThereImportOptions()
    ) {
      return UNSETTLED;
    }

    const bgState =
      background && mapLayers[0] ? layerToStateConfig(mapLayers[0]) : null;
    if (background && (!bgState || isDrawingLayerState(bgState))) {
      return UNSETTLED;
    }
    const layers = layersToStateConfig(mapLayers);

    const isDefault =
      layers.length === 0 &&
      (background?.data as { id?: string } | undefined)?.id ===
        AVAILABLE_BACKGROUNDS.colorMap &&
      (bgState?.opacity ?? 1) === 1 &&
      bgState?.isVisible !== false;
    if (isDefault) {
      return entryFor(null);
    }

    return entryFor(
      normalizeSnapshot({
        layers,
        bg_layer: bgState as LayerState | null,
      }),
    );
  });

  // -------------------------------------------------------------------------
  // Viewport <-> hash
  // -------------------------------------------------------------------------

  function currentViewport(): Viewport | null {
    const zoom = positionStore.zoom;
    const center = positionStore.centerEpsg4326;
    if (zoom === undefined || !center) {
      return null;
    }
    return { zoom, lng: center[0], lat: center[1] };
  }

  function writeViewportHash() {
    const viewport = currentViewport();
    if (!viewport) {
      return;
    }
    const url = new URL(window.location.href);
    url.hash = formatHash(viewport);
    if (url.href !== window.location.href) {
      // keep vue-router's history state, never create an entry
      replaceUrlKeepingRouterState(url);
    }
  }

  const writeViewportHashDebounced = useDebounceFn(
    writeViewportHash,
    VIEWPORT_DEBOUNCE_MS,
  );

  async function applyViewport(viewport: Viewport) {
    if (!olMap.value) {
      await new Promise<void>((resolve) => {
        const stop = watch(olMap, (map) => {
          if (map) {
            stop();
            resolve();
          }
        });
      });
    }
    await nextTick();
    const view = olMap.value?.getView();
    if (!view) {
      return;
    }
    const center = proj4(WGS84.epsg, view.getProjection().getCode(), [
      viewport.lng,
      viewport.lat,
    ]);
    logDebug("Applying viewport", viewport);
    view.setCenter(center);
    view.setZoom(viewport.zoom);
  }

  // -------------------------------------------------------------------------
  // State autosave -> `state` param
  // -------------------------------------------------------------------------

  /** true while a state is being applied: changes are not user changes */
  let applying = false;
  /** bumped whenever the URL state is applied from outside (popstate, load) */
  let epoch = 0;
  let saveSeq = 0;
  let lastEntry: Entry | null = null;
  let pending: { entry: Entry; mode: HistoryMode } | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let chain: Promise<void> = Promise.resolve();

  async function idForEntry(entry: Entry): Promise<string | null | false> {
    if (!entry.snapshot) {
      return null;
    }
    const cached = idByKey.get(entry.key);
    if (cached) {
      return cached;
    }
    // the canonical JSON (sorted keys) is what is sent to the service
    const body = JSON.parse(entry.key) as AppState;
    const id = await postStateToStateId(body);
    if (!id) {
      return false;
    }
    idByKey.set(entry.key, id);
    snapshotById.set(id, entry.snapshot);
    return id;
  }

  async function writeStateToUrl(id: string | null, mode: HistoryMode) {
    const route = router.currentRoute.value;
    const query = { ...route.query };
    if (id) {
      query[URL_PARAM_STATE] = id;
    } else {
      delete query[URL_PARAM_STATE];
    }
    currentId = id;
    logDebug(`${mode}State`, id);
    await router[mode]({
      path: route.path,
      query,
      hash: window.location.hash,
    });
  }

  function flush() {
    clearTimeout(timer);
    if (!pending) {
      return;
    }
    const { entry, mode } = pending;
    pending = null;
    const seq = ++saveSeq;
    const myEpoch = epoch;

    chain = chain.then(async () => {
      if (myEpoch !== epoch) {
        return;
      }
      const id = await idForEntry(entry);
      // a popstate / load happened meanwhile: this save is obsolete
      if (myEpoch !== epoch || id === false) {
        return;
      }
      // a newer save replaces this one: only discrete changes keep their
      // own history entry
      if (mode === "replace" && seq !== saveSeq) {
        return;
      }
      if (id === currentId) {
        return;
      }
      await writeStateToUrl(id, mode);
    });
  }

  function onStateChange(entry: Entry, forcedMode?: HistoryMode) {
    if (!lastEntry || entry.key === lastEntry.key) {
      lastEntry = entry;
      return;
    }
    const mode: HistoryMode =
      forcedMode ??
      (structureKey(entry, ["opacity"]) === structureKey(lastEntry, ["opacity"])
        ? "replace"
        : "push");
    lastEntry = entry;

    if (pending?.mode === "push" && mode === "push") {
      // two discrete changes within the debounce window: each gets its own
      // history entry
      flush();
    }
    pending = {
      entry,
      mode: pending?.mode === "push" || mode === "push" ? "push" : "replace",
    };
    clearTimeout(timer);
    timer = setTimeout(flush, SAVE_DEBOUNCE_MS);
  }

  watch(currentEntry, (entry) => {
    if (entry === UNSETTLED || applying) {
      return;
    }
    onStateChange(entry);
  });

  // -------------------------------------------------------------------------
  // Applying a state (load / popstate)
  // -------------------------------------------------------------------------

  async function waitForSettled(): Promise<Entry | null> {
    const start = Date.now();
    while (Date.now() - start < SETTLE_TIMEOUT_MS) {
      await new Promise((resolve) => setTimeout(resolve, 100));
      const entry = currentEntry.value;
      if (entry !== UNSETTLED && !layerStore.isThereImportOptions()) {
        await nextTick();
        return entry;
      }
    }
    log.warn("useUrlStateSync: state did not settle in time");
    return currentEntry.value === UNSETTLED ? null : currentEntry.value;
  }

  function defaultState(): AppState {
    const url = new URL(catalogItemsUrl(AVAILABLE_BACKGROUNDS.colorMap));
    url.searchParams.set("lang", $i18n.locale.value);
    return {
      layers: [],
      bg_layer: { layerUrl: url.toString(), type: "dataset" },
    };
  }

  /**
   * Fast path: same layers, only visibility/opacity differ -> no reload of
   * all layers (makes Back after a toggle / opacity change instant)
   */
  function tryApplyInPlace(target: Entry): boolean {
    const current = currentEntry.value;
    if (
      current === UNSETTLED ||
      !current.snapshot ||
      !target.snapshot ||
      structureKey(current, ["opacity", "isVisible"]) !==
        structureKey(target, ["opacity", "isVisible"])
    ) {
      return false;
    }
    const startIndex = mapViewStore.mapLayers.length - layerStore.layers.length;
    const overlays = mapViewStore.mapLayers
      .slice(startIndex)
      .filter((layer) => layerToStateConfig(layer) !== null);
    const pairs: Array<[string, LayerEntry | null | undefined]> = overlays.map(
      (layer, i) => [layer.uuid, target.snapshot!.layers?.[i]],
    );
    if (layerStore.backgroundLayer && mapViewStore.mapLayers[0]) {
      pairs.push([mapViewStore.mapLayers[0].uuid, target.snapshot.bg_layer]);
    }
    for (const [uuid, config] of pairs) {
      mapViewStore.setVisibility(uuid, config?.isVisible ?? true);
      mapViewStore.updateLayerOpacity(uuid, config?.opacity ?? 1);
    }
    return true;
  }

  async function applyStateId(id: string | null) {
    const myEpoch = ++epoch;
    pending = null;
    clearTimeout(timer);
    applying = true;

    try {
      let snapshot: Snapshot | null = null;
      if (id) {
        snapshot = snapshotById.get(id) ?? null;
        if (!snapshot) {
          const response = await fetchStateFromStateId(id);
          if (myEpoch !== epoch) {
            return;
          }
          if (response) {
            snapshot = normalizeSnapshot(response.state);
            snapshotById.set(id, snapshot);
            idByKey.set(canonicalJson(snapshot), id);
          } else {
            toaster.showWarning($i18n.t("state.restoreUnableWarning"));
          }
        }
      }

      const target = entryFor(snapshot);
      currentId = snapshot ? id : null;
      logDebug("Applying state", id, snapshot);

      if (!tryApplyInPlace(target)) {
        // merge onto the defaults; the viewport (`map`) is never taken from
        // the snapshot
        const state: AppState = snapshot
          ? { layers: [], ...structuredClone(toRaw(snapshot)) }
          : defaultState();
        await importState({ version: APP_STATE_CONFIG_VERSION, state });
      }

      const settled = await waitForSettled();
      if (myEpoch !== epoch) {
        return;
      }
      lastEntry = target;
      applying = false;
      // if what we ended up with differs from the snapshot (missing layers
      // skipped, defaults filled in...) update the URL, without a new entry
      if (settled && settled.key !== target.key) {
        onStateChange(settled, "replace");
      } else if (!snapshot && id) {
        // the requested snapshot could not be loaded: drop it from the URL
        await writeStateToUrl(null, "replace");
      }
    } finally {
      if (myEpoch === epoch) {
        applying = false;
      }
    }
  }

  // -------------------------------------------------------------------------
  // Popstate / in-app navigation
  // -------------------------------------------------------------------------

  let isPopNavigation = false;

  function onPopState() {
    void handlePopState();
  }

  async function handlePopState() {
    isPopNavigation = true;
    const { id, viewport } = readUrl();
    logDebug("popstate", id, viewport);
    if (id !== currentId) {
      await applyStateId(id);
    }
    if (viewport) {
      await applyViewport(viewport);
    }
  }

  /**
   * In-app navigation (e.g. opening a dataset detail) drops the query and
   * hash: put them back so that the address bar stays a shareable link.
   */
  function restoreUrlAfterNavigation(to: { path: string }) {
    if (isPopNavigation) {
      isPopNavigation = false;
      return;
    }
    if (!isMapPath(to.path)) {
      return;
    }
    const url = new URL(window.location.href);
    if (currentId) {
      url.searchParams.set(URL_PARAM_STATE, currentId);
    } else {
      url.searchParams.delete(URL_PARAM_STATE);
    }
    const viewport = currentViewport();
    if (!url.hash.startsWith(HASH_PREFIX) && viewport) {
      url.hash = formatHash(viewport);
    }
    if (url.href !== window.location.href) {
      replaceUrlKeepingRouterState(url);
    }
  }
  let removeAfterEach: (() => void) | undefined;

  watch(
    () => [positionStore.zoom, positionStore.centerEpsg4326],
    () => writeViewportHashDebounced(),
  );

  onMounted(async () => {
    window.addEventListener("popstate", onPopState);
    removeAfterEach = router.afterEach(restoreUrlAfterNavigation);

    if (!initialized) {
      // first time on the map in this page load: the URL is the source of truth
      initialized = true;
      const { id, viewport } = readUrl();
      if (viewport) {
        void applyViewport(viewport);
      }
      if (id) {
        await applyStateId(id);
      } else {
        // defaults: wait for the default background to be in place
        applying = true;
        const settled = await waitForSettled();
        applying = false;
        lastEntry = entryFor(null);
        if (settled && settled.key !== DEFAULT_KEY) {
          // e.g. state restored from the session on another page before
          onStateChange(settled, "replace");
        }
      }
    } else {
      // coming back to the map: keep the in-memory state
      lastEntry = currentEntry.value === UNSETTLED ? null : currentEntry.value;
    }
    writeViewportHash();
  });

  onUnmounted(() => {
    window.removeEventListener("popstate", onPopState);
    removeAfterEach?.();
    // don't lose a pending change when leaving the map
    flush();
  });
}
