import type * as layersModule from "@swissgeo/layers";
import type { MapClickEvent } from "@swissgeo/map";

import { mockNuxtImport, mountSuspended } from "@nuxt/test-utils/runtime";
import { flushPromises } from "@vue/test-utils";
import { useToolboxStore } from "~/stores/toolbox";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { computed, defineComponent } from "vue";

import BaseMapViewer from "../BaseMapViewer.vue";

const DISTRIBUTION_URL = "https://example.test/distributions";

const {
  featureState,
  isDesktop,
  recenterAboveDrawer,
  removeSelection,
  toastAdd,
} = await vi.hoisted(async () => ({
  // Reactive, so the drawer reacts when a request ends
  featureState: (await import("vue")).reactive({
    hasSelectedFeatures: false,
    isFeatureInfoEnabled: true,
  }),
  isDesktop: { value: true },
  recenterAboveDrawer: vi.fn(),
  removeSelection: vi.fn(),
  toastAdd: vi.fn(),
}));

mockNuxtImport("useIsDesktop", () => () => isDesktop);
mockNuxtImport("useToaster", () => () => ({ add: toastAdd }));
vi.mock("@/components/featuresinfo/useRecenterAboveDrawer", () => ({
  useRecenterAboveDrawer: () => ({ recenterAboveDrawer }),
}));

const LAYER_1_FEATURE_INFO = {
  protocol: "geoadmin:features",
  baseUrl: "https://example.test/MapServer",
};

const mockLayers = [
  {
    uuid: "layer-1",
    layerId: "1",
    type: "dataset",
    displayName: "Layer 1",
    opacity: 1,
    info: {
      displayName: "Layer 1",
      featureInfoInformation: LAYER_1_FEATURE_INFO,
    },
    data: {
      id: "dat_test-dataset",
      links: [{ rel: "distributions", href: DISTRIBUTION_URL }],
    },
  },
  {
    uuid: "layer-2",
    layerId: "2",
    displayName: "Layer 2",
    opacity: 1,
  },
];

const getMapLayers = vi.fn(() => computed(() => mockLayers));
// the click handler checks visibility, this allows us to set it per test
const layerVisibility: Record<
  string,
  { isVisible: boolean; opacity: number | null | undefined } | undefined
> = {};
const getMapLayerFromUuid = vi.fn((uuid: string) => layerVisibility[uuid]);

mockNuxtImport("useMapViewStore", () => {
  return () => ({
    getMapLayers,
    getMapLayerFromUuid,
  });
});
vi.mock("@swissgeo/layers", async (importOriginal) => {
  const actual = await importOriginal<typeof layersModule>();
  // refs inside reactive(...): the reactive wrapper auto-unwraps for normal
  // consumers, while pinia's storeToRefs (which toRaw()s the store and only
  // keeps isRef/isReactive values) still finds the refs — without this, the
  // drawing store crashed during handleMapClickEvent's isDrawingActive()
  // path and the click never reached selectFeatures.
  const { reactive, ref } = await import("vue");
  return {
    isDatasetLayer: (layer: { type: string }) => layer.type === "dataset",
    getLayerOrigin: actual.getLayerOrigin,
    useLayerStore: () =>
      reactive({
        layers: ref(mockLayers),
        backgroundLayer: ref({ uuid: "layer-1" }),
      }),
  };
});

vi.mock("~/stores/mapView", () => ({
  useMapViewStore: () => ({
    getMapLayers,
    getMapLayerFromUuid,
  }),
}));

vi.mock("@swissgeo/feature", () => ({
  selectFeatures: vi.fn(),
  FEATURE_LIMIT: 10,

  useFeaturesStore: () => ({
    get hasSelectedFeatures() {
      return featureState.hasSelectedFeatures;
    },
    $reset: vi.fn(),
    removeSelection,
    getWmsCapability: vi.fn(() => undefined),
  }),
}));

vi.mock("@swissgeo/map", async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  return {
    ...actual,
    usePositionStore: () => ({
      projection: { epsgNumber: 2056 },
    }),
  };
});

import { useNuxtApp } from "nuxt/app";

mockNuxtImport("useRuntimeConfig", () => () => {
  const config = useNuxtApp().$config;
  return {
    ...config,
    public: {
      ...config.public,
      featureFlags: {
        ...config.public.featureFlags,
        enableFeatureInfo: featureState.isFeatureInfoEnabled,
        enablePositionPopup: true,
      },
    },
  };
});

import { selectFeatures } from "@swissgeo/feature";

const selectFeaturesSpy = vi.mocked(selectFeatures);

const SourceToMapDataConverterStub = defineComponent({
  name: "SourceToMapDataConverter",
  props: ["sourceBgLayer", "sourceData"],
  template: "<div data-testid='converter' />",
});

const ToolboxStub = defineComponent({
  name: "Toolbox",
  template: "<div data-testid='toolbox' />",
});

const FeatureInfoPopoverStub = defineComponent({
  name: "FeaturesinfoFeatureInfoPopover",
  template: "<div data-testid='feature-info-popover' />",
});

const MapModuleStub = defineComponent({
  name: "MapModule",
  props: [
    "layers",
    "customLayerRenderers",
    "displayMode",
    "compareSliderActive",
    "compareRatio",
    "compareSliderClippedLayer",
    "zoomOnlyCtrl",
    "canSelectFeatures",
  ],
  emits: ["update:compare-ratio", "map-click"],
  template: '<div data-testid="map-module"><slot name="map-ui" /></div>',
});

const fetchSpy = vi.fn();

function clickEvent(
  vectorFeaturesPerLayer: MapClickEvent["vectorFeaturesPerLayer"] = {},
  pixel: MapClickEvent["pixel"] = [10, 10],
): MapClickEvent {
  return {
    coordinate: [2600000, 1200000],
    pixel,
    extent: [2599000, 1199000, 2601000, 1201000],
    viewportSize: [800, 600],
    vectorFeaturesPerLayer,
  };
}

function setAllLayersVisible(): void {
  layerVisibility["layer-1"] = { isVisible: true, opacity: 1 };
  layerVisibility["layer-2"] = { isVisible: true, opacity: 1 };
}

describe("BaseMapViewer — map click abort handling", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fetchSpy.mockReset();
    vi.stubGlobal("fetch", fetchSpy);
    setAllLayersVisible();
  });

  async function createWrapper() {
    return await mountSuspended(BaseMapViewer, {
      global: {
        stubs: {
          ClientOnly: {
            template: "<div><slot /></div>",
          },
          MapModule: MapModuleStub,
          SourceToMapDataConverter: SourceToMapDataConverterStub,
          Toolbox: ToolboxStub,
          FeaturesinfoFeatureInfoPopover: FeatureInfoPopoverStub,
        },
      },
    });
  }

  it("aborts the previous click's signal and identifies only for the latest click", async () => {
    const wrapper = await createWrapper();
    const mapModule = wrapper.getComponent(MapModuleStub);

    mapModule.vm.$emit("map-click", clickEvent());
    await vi.waitFor(() => expect(selectFeaturesSpy).toHaveBeenCalledTimes(1));
    const firstSignal = selectFeaturesSpy.mock.calls[0]![4]!.abortSignal!;
    expect(firstSignal.aborted).toBe(false);

    mapModule.vm.$emit("map-click", clickEvent());

    expect(firstSignal.aborted).toBe(true);

    await vi.waitFor(() => expect(selectFeaturesSpy).toHaveBeenCalledTimes(2));
    const secondCall = selectFeaturesSpy.mock.calls[1]!;
    const extent = secondCall[0];
    const epsgNumber = secondCall[1];
    const sources = secondCall[3];
    const { limit, abortSignal: secondSignal } = secondCall[4]!;
    expect(extent).toEqual(clickEvent().extent);
    expect(epsgNumber).toBe(2056);
    expect(limit).toBe(10);
    expect(secondSignal).not.toBe(firstSignal);
    expect(secondSignal!.aborted).toBe(false);
    // layer-1 and layer-2 both pass the filter
    expect(sources).toHaveLength(2);
    expect(sources[0]).toMatchObject({
      layerUuid: "layer-1",
      origin: { kind: "dataset", datasetId: "dat_test-dataset" },
    });
  });

  it("drops the result of a layer that is removed while its request runs", async () => {
    const removedLayer = mockLayers[1]!;
    selectFeaturesSpy.mockImplementationOnce(() => {
      mockLayers.splice(1, 1);
      return Promise.resolve();
    });

    try {
      const wrapper = await createWrapper();
      wrapper.getComponent(MapModuleStub).vm.$emit("map-click", clickEvent());
      await flushPromises();

      expect(removeSelection.mock.calls).toEqual([["layer-2"]]);
    } finally {
      mockLayers.push(removedLayer);
    }
  });

  it("passes a fresh, non-aborted AbortSignal to selectFeatures", async () => {
    const wrapper = await createWrapper();
    wrapper.getComponent(MapModuleStub).vm.$emit("map-click", clickEvent());

    await vi.waitFor(() => expect(selectFeaturesSpy).toHaveBeenCalledTimes(1));
    const signal = selectFeaturesSpy.mock.calls[0]![4]!.abortSignal!;
    expect(signal).toBeInstanceOf(AbortSignal);
    expect(signal.aborted).toBe(false);
  });

  it("suppresses feature detection while the drawing panel is open and resumes after it closes", async () => {
    const wrapper = await createWrapper();
    const toolboxStore = useToolboxStore();
    const mapModule = wrapper.getComponent(MapModuleStub);

    toolboxStore.toggleDetailPanel("drawing");
    mapModule.vm.$emit("map-click", clickEvent());
    await nextTick();

    expect(selectFeaturesSpy).not.toHaveBeenCalled();
    // The map shows no pointer over features meanwhile
    expect(mapModule.props("canSelectFeatures")).toBe(false);

    toolboxStore.closeDetailPanel();
    await nextTick();
    expect(mapModule.props("canSelectFeatures")).toBe(true);
    mapModule.vm.$emit("map-click", clickEvent());

    await vi.waitFor(() => expect(selectFeaturesSpy).toHaveBeenCalledOnce());
  });

  it("resumes feature detection when switching from drawing to another panel", async () => {
    const wrapper = await createWrapper();
    const toolboxStore = useToolboxStore();
    toolboxStore.toggleDetailPanel("drawing");
    toolboxStore.toggleDetailPanel("share");

    wrapper.getComponent(MapModuleStub).vm.$emit("map-click", clickEvent());

    await vi.waitFor(() => expect(selectFeaturesSpy).toHaveBeenCalledOnce());
    toolboxStore.closeDetailPanel();
  });

  it("builds the sources from the stored layer info without any fetching", async () => {
    const wrapper = await createWrapper();
    wrapper.getComponent(MapModuleStub).vm.$emit("map-click", clickEvent());

    await vi.waitFor(() => expect(selectFeaturesSpy).toHaveBeenCalledTimes(1));
    // the click path never fetches anymore: everything comes from the stores
    expect(fetchSpy).not.toHaveBeenCalled();
    const sources = selectFeaturesSpy.mock.calls[0]![3];
    const source = sources[0]!;
    expect(source.getFeatureInfoInformation).toEqual(LAYER_1_FEATURE_INFO);
    expect(source.layerName).toBeNull();
    expect(source.origin).toEqual({
      kind: "dataset",
      datasetId: "dat_test-dataset",
    });
  });

  it("passes the click's pre-resolved vector features through to selectFeatures", async () => {
    const vectorFeature = {
      type: "Feature" as const,
      geometry: {
        type: "Point" as const,
        coordinates: [2600000, 1200000] as [number, number],
      },
      properties: { name: "test" },
    };

    const wrapper = await createWrapper();
    wrapper
      .getComponent(MapModuleStub)
      .vm.$emit("map-click", clickEvent({ "layer-1": [vectorFeature] }));

    await vi.waitFor(() => expect(selectFeaturesSpy).toHaveBeenCalledTimes(1));
    const sources = selectFeaturesSpy.mock.calls[0]![3];
    const source = sources[0]!;
    expect(source.preResolvedFeatures).toEqual([vectorFeature]);
  });
});

describe("BaseMapViewer — identify-source filtering", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fetchSpy.mockReset();
    vi.stubGlobal("fetch", fetchSpy);
    setAllLayersVisible();
  });

  async function createWrapper(props: Record<string, unknown> = {}) {
    return await mountSuspended(BaseMapViewer, {
      props,
      global: {
        stubs: {
          ClientOnly: {
            template: "<div><slot /></div>",
          },
          MapModule: MapModuleStub,
          SourceToMapDataConverter: SourceToMapDataConverterStub,
          Toolbox: ToolboxStub,
          FeaturesinfoFeatureInfoPopover: FeatureInfoPopoverStub,
        },
      },
    });
  }

  async function sourceUuidsAfterClick(
    wrapper: Awaited<ReturnType<typeof createWrapper>>,
    event: MapClickEvent,
  ): Promise<string[]> {
    wrapper.getComponent(MapModuleStub).vm.$emit("map-click", event);
    await vi.waitFor(() => expect(selectFeaturesSpy).toHaveBeenCalledOnce());
    const sources = selectFeaturesSpy.mock.calls[0]![3] as Array<{
      layerUuid: string;
    }>;
    return sources.map((source) => source.layerUuid);
  }

  it("filters out hidden layers (isVisible === false)", async () => {
    layerVisibility["layer-2"] = { isVisible: false, opacity: 1 };

    const wrapper = await createWrapper();
    const uuids = await sourceUuidsAfterClick(wrapper, clickEvent());

    expect(uuids).toEqual(["layer-1"]);
  });

  it("filters out layers with an opacity of 0", async () => {
    layerVisibility["layer-2"] = { isVisible: true, opacity: 0 };

    const wrapper = await createWrapper();
    const uuids = await sourceUuidsAfterClick(wrapper, clickEvent());

    expect(uuids).toEqual(["layer-1"]);
  });

  it("keeps layers with a null opacity (null is interpreted as fully visible)", async () => {
    // at startup, map layers can carry a `null` opacity, which the mapviewer
    // interprets as `1`
    layerVisibility["layer-2"] = { isVisible: true, opacity: null };

    const wrapper = await createWrapper();
    const uuids = await sourceUuidsAfterClick(wrapper, clickEvent());

    expect(uuids).toEqual(["layer-1", "layer-2"]);
  });

  it("keeps layers with an undefined opacity (undefined is interpreted as fully visible)", async () => {
    // layers freshly added through the conversion pipeline can carry an
    // `undefined` opacity (no import options and no style-defined default,
    // the mapviewer interprets it as `1`
    layerVisibility["layer-2"] = { isVisible: true, opacity: undefined };

    const wrapper = await createWrapper();
    const uuids = await sourceUuidsAfterClick(wrapper, clickEvent());

    expect(uuids).toEqual(["layer-1", "layer-2"]);
  });

  it("drops layers that have no converted map layer yet", async () => {
    // allowlist semantics: pending conversion = not identifiable
    delete layerVisibility["layer-2"];

    const wrapper = await createWrapper();
    const uuids = await sourceUuidsAfterClick(wrapper, clickEvent());

    expect(uuids).toEqual(["layer-1"]);
  });

  it("drops the compare-clipped layer when the click is right of the slider", async () => {
    const wrapper = await createWrapper({
      compareSliderActive: true,
      compareRatio: 0.5,
      compareSliderClippedLayer: {
        uuid: "layer-1",
        layerId: "1",
        displayName: "Layer 1",
      },
    });

    // pixel[0]=700 > 0.5 * 800 → right of the bar
    const uuids = await sourceUuidsAfterClick(
      wrapper,
      clickEvent({}, [700, 10]),
    );

    expect(uuids).toEqual(["layer-2"]);
  });

  it("keeps the compare-clipped layer when the click is left of the slider", async () => {
    const wrapper = await createWrapper({
      compareSliderActive: true,
      compareRatio: 0.5,
      compareSliderClippedLayer: {
        uuid: "layer-1",
        layerId: "1",
        displayName: "Layer 1",
      },
    });

    // pixel[0]=100 < 0.5 * 800 → left of the bar, clipped layer visible there
    const uuids = await sourceUuidsAfterClick(
      wrapper,
      clickEvent({}, [100, 10]),
    );

    expect(uuids).toEqual(["layer-1", "layer-2"]);
  });

  it("keeps the clipped layer on right-side clicks when the slider is inactive", async () => {
    const wrapper = await createWrapper({
      compareSliderClippedLayer: {
        uuid: "layer-1",
        layerId: "1",
        displayName: "Layer 1",
      },
    });

    const uuids = await sourceUuidsAfterClick(
      wrapper,
      clickEvent({}, [700, 10]),
    );

    expect(uuids).toEqual(["layer-1", "layer-2"]);
  });

  // Small remark here: in production, if we have
  // layers, an active compare slider, a compare ratio, and no cut layer,
  // it should be an error (or a transitory state, but unlikely). This test is mainly
  // here to fully test the guard in front of the filter.
  it("keeps the clipped layer when no clipped layer is set", async () => {
    const wrapper = await createWrapper({
      compareSliderActive: true,
      compareRatio: 0.5,
    });

    const uuids = await sourceUuidsAfterClick(
      wrapper,
      clickEvent({}, [700, 10]),
    );

    expect(uuids).toEqual(["layer-1", "layer-2"]);
  });
});

describe("BaseMapViewer — feature info on mobile", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setAllLayersVisible();
    isDesktop.value = false;
    featureState.isFeatureInfoEnabled = true;
    featureState.hasSelectedFeatures = false;
    selectFeaturesSpy.mockImplementation(() => {
      featureState.hasSelectedFeatures = true;
      return Promise.resolve();
    });
  });

  async function tapMap() {
    const wrapper = await mountSuspended(BaseMapViewer, {
      global: {
        stubs: {
          ClientOnly: { template: "<div><slot /></div>" },
          MapModule: MapModuleStub,
          SourceToMapDataConverter: SourceToMapDataConverterStub,
          Toolbox: ToolboxStub,
          FeaturesinfoFeatureInfoDrawer: true,
        },
      },
    });
    wrapper.getComponent(MapModuleStub).vm.$emit("map-click", clickEvent());
    await vi.waitFor(() => expect(selectFeaturesSpy).toHaveBeenCalledOnce());
    await flushPromises();
    return wrapper;
  }

  it("moves the tapped point above the drawer when the tap has hits", async () => {
    await tapMap();

    expect(recenterAboveDrawer).toHaveBeenCalledOnce();
    expect(toastAdd).not.toHaveBeenCalled();
  });

  it("shows a toast instead of the drawer when the tap has no hits", async () => {
    selectFeaturesSpy.mockImplementation(() => {
      featureState.hasSelectedFeatures = false;
      return Promise.resolve();
    });

    const wrapper = await tapMap();

    expect(toastAdd).toHaveBeenCalledWith(
      expect.objectContaining({
        description: "No information available.",
      }),
    );
    expect(recenterAboveDrawer).not.toHaveBeenCalled();
    expect(wrapper.find("featuresinfo-feature-info-drawer-stub").exists()).toBe(
      false,
    );
  });

  it("keeps the drawer closed while the tap loads", async () => {
    let finish: () => void = () => {};
    selectFeaturesSpy.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          finish = () => {
            featureState.hasSelectedFeatures = true;
            resolve();
          };
        }),
    );

    const wrapper = await tapMap();

    expect(wrapper.find("featuresinfo-feature-info-drawer-stub").exists()).toBe(
      false,
    );
    finish();
    await flushPromises();
    expect(wrapper.find("featuresinfo-feature-info-drawer-stub").exists()).toBe(
      true,
    );
  });

  it("shows nothing when the tapped layers are removed while the tap loads", async () => {
    let removedLayers: typeof mockLayers = [];
    selectFeaturesSpy.mockImplementation(() => {
      removedLayers = mockLayers.splice(0);
      featureState.hasSelectedFeatures = false;
      return Promise.resolve();
    });

    try {
      await tapMap();

      expect(toastAdd).not.toHaveBeenCalled();
      expect(recenterAboveDrawer).not.toHaveBeenCalled();
    } finally {
      mockLayers.push(...removedLayers);
    }
  });

  it("shows a toast when the feature info flag is off", async () => {
    featureState.isFeatureInfoEnabled = false;

    await tapMap();

    expect(toastAdd).toHaveBeenCalledOnce();
    expect(recenterAboveDrawer).not.toHaveBeenCalled();
  });
});
