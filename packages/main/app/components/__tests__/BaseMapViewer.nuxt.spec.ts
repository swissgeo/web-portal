import type { Mock } from "vitest";

import { mockNuxtImport, mountSuspended } from "@nuxt/test-utils/runtime";
import { RequestError } from "@swissgeo/shared";
import { describe, it, expect, beforeEach, vi } from "vitest";
import { computed, defineComponent, nextTick } from "vue";

import BaseMapViewer from "../BaseMapViewer.vue";

// -----------------------------------------------------------------------------
// Mocks
// -----------------------------------------------------------------------------

const {
  clearImportOptions,
  clearLayerDimensions,
  clearLayerExpansion,
  clearWmsCapability,
  logError,
  removeMapLayer,
  removeSourceLayer,
  setBackground,
  showLayerError,
  showMapUnavailable,
} = vi.hoisted(() => ({
  clearImportOptions: vi.fn(),
  clearLayerDimensions: vi.fn(),
  clearLayerExpansion: vi.fn(),
  clearWmsCapability: vi.fn(),
  logError: vi.fn(),
  removeMapLayer: vi.fn(),
  removeSourceLayer: vi.fn(),
  setBackground: vi.fn(),
  showLayerError: vi.fn(),
  showMapUnavailable: vi.fn(),
}));
type SelectedFeatureGeoJson = {
  type: "Feature";
  properties: Record<string, string>;
  geometry: unknown;
};

type FeatureStoreState = {
  hasSelectedFeatures: boolean;
  getFeaturesGeoJSON: {
    type: "FeatureCollection";
    features: SelectedFeatureGeoJson[];
  };
  $reset: Mock;
};

const { getFeatureStoreState, setFeatureStoreState } = vi.hoisted(() => {
  let state: FeatureStoreState | null = null;
  return {
    getFeatureStoreState: () => state!,
    setFeatureStoreState: (built: FeatureStoreState) => {
      state = built;
    },
  };
});

vi.mock("@swissgeo/feature", async () => {
  const { reactive } = await import("vue");
  const state: FeatureStoreState = reactive({
    hasSelectedFeatures: false,
    getFeaturesGeoJSON: { type: "FeatureCollection", features: [] },
    $reset: vi.fn(() => {
      state.hasSelectedFeatures = false;
      state.getFeaturesGeoJSON = { type: "FeatureCollection", features: [] };
    }),
  });
  // mirror the real store surface with live (reactive) reads — spreading the
  // reactive state would snapshot the values and break v-if reactivity
  const store = {
    get hasSelectedFeatures() {
      return state.hasSelectedFeatures;
    },
    get getFeaturesGeoJSON() {
      return state.getFeaturesGeoJSON;
    },
    $reset: state.$reset,
    clearWmsCapability,
  };
  setFeatureStoreState(state);
  return {
    selectFeatures: vi.fn(),
    FEATURE_LIMIT: 10,
    useFeaturesStore: () => store,
  };
});

const mockLayers = [
  {
    uuid: "layer-1",
    layerId: "1",
    displayName: "Layer 1",
    opacity: undefined,
  },
  {
    uuid: "layer-2",
    layerId: "2",
    displayName: "Layer 2",
    opacity: 0.5,
  },
  {
    uuid: "layer-3",
    layerId: "3",
    displayName: "Layer 3",
    opacity: null,
  },
  {
    uuid: "layer-4",
    layerId: "4",
    displayName: "Layer 4",
    opacity: 1,
  },
  {
    uuid: "layer-5",
    layerId: "5",
    displayName: "Layer 5",
    opacity: 0,
  },
];

const mockBackgroundLayer = {
  uuid: "layer-1",
};

const getMapLayers = vi.fn(() => computed(() => mockLayers));

mockNuxtImport("useMapViewStore", () => {
  return () => ({
    getMapLayers,
    getMapLayerFromUuid: vi.fn(() => undefined),
    removeLayer: removeMapLayer,
    clearLayerExpansion,
  });
});
// The popover and the disabled notice show on desktop only
mockNuxtImport("useIsDesktop", () => () => ({ value: true }));
mockNuxtImport("useI18n", () => () => ({
  t: (key: string) => key,
  locale: { value: "en" },
}));
mockNuxtImport("useToaster", () => () => ({
  showLayerError,
  showMapUnavailable,
}));

vi.mock("@swissgeo/dimension", () => ({
  // getDimensions: the toolbox store's showTimeSliderButton computed reads it
  // per layer — the mock must return undefined (no time dimensions) rather
  // than explode.
  useDimensionsStore: () => ({
    clearLayerDimensions,
    getDimensions: () => undefined,
  }),
}));
vi.mock("@swissgeo/layers", async () => {
  // refs inside reactive(...): the reactive wrapper auto-unwraps for normal
  // consumers (`layerStore.layers`), while pinia's storeToRefs — which
  // toRaw()s the store and only keeps isRef/isReactive values — still finds
  // the refs. Without this, the drawing store's
  // `const { layers } = storeToRefs(useLayerStore())` destructured undefined
  // and crashed its isDrawingLayerInLayerStore computed, aborting
  // BaseMapViewer's setup mid-way.
  const { reactive, ref } = await import("vue");
  return {
    useLayerStore: () =>
      reactive({
        layers: ref(mockLayers),
        backgroundLayer: ref(mockBackgroundLayer),
        clearImportOptions,
        removeLayer: removeSourceLayer,
        setBackground,
      }),
  };
});

vi.mock("@swissgeo/log", () => ({
  default: { error: logError },
}));

vi.mock("~/stores/mapViewStore", () => ({
  useMapViewStore: () => ({
    getMapLayers,
  }),
}));

import { useNuxtApp } from "nuxt/app";

const featureFlagControl = vi.hoisted(() => ({
  enableFeatureInfo: true,
}));

mockNuxtImport("useRuntimeConfig", () => () => {
  const config = useNuxtApp().$config;
  return {
    ...config,
    public: {
      ...config.public,
      featureFlags: {
        ...config.public.featureFlags,
        enableFeatureInfo: featureFlagControl.enableFeatureInfo,
      },
    },
  };
});

const SourceToMapDataConverterStub = defineComponent({
  name: "SourceToMapDataConverter",
  props: ["sourceBgLayer", "sourceData"],
  emits: ["layerError"],
  template: "<div data-testid='converter' />",
});

const ToolboxStub = defineComponent({
  name: "Toolbox",
  template: "<div data-testid='toolbox' />",
});

const FeatureInfoPopoverStub = defineComponent({
  name: "FeaturesinfoFeatureInfoPopover",
  emits: ["close"],
  template: "<div data-testid='feature-info-popover' />",
});

const FeatureInfoDisabledStub = defineComponent({
  name: "FeaturesinfoFeatureInfoDisabled",
  emits: ["close"],
  template: "<div data-testid='feature-info-disabled' />",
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
  ],
  emits: ["layerError", "update:compare-ratio"],
  template: `
    <div data-testid="map-module">
      <slot />
      <slot name="map-ui" />
      <slot
        name="context-menu-popup"
        :foo="'bar'"
      />
    </div>
  `,
});

describe("BaseMapViewer", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mockLayers[0]!.opacity = undefined;
    mockLayers[1]!.opacity = 0.5;
    mockLayers[2]!.opacity = null;
    mockLayers[3]!.opacity = 1;
    mockLayers[4]!.opacity = 0;

    getFeatureStoreState().hasSelectedFeatures = false;
    featureFlagControl.enableFeatureInfo = true;
  });

  async function createWrapper(props = {}) {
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
          FeaturesinfoFeatureInfoDisabled: FeatureInfoDisabledStub,
        },
      },
    });
  }

  it("renders correctly the various components", async () => {
    const wrapper = await createWrapper();

    expect(wrapper.find("[data-testid='map-module']").exists()).toBe(true);
    expect(wrapper.find("[data-testid='converter']").exists()).toBe(true);
    expect(wrapper.find("[data-testid='toolbox']").exists()).toBe(true);
  });

  it("does not render the Toolbox when in print mode", async () => {
    const wrapper = await createWrapper({
      displayMode: "print",
    });

    expect(wrapper.find("[data-testid='toolbox']").exists()).toBe(false);
  });

  describe("feature info popover", () => {
    it("is not rendered without a selection", async () => {
      const wrapper = await createWrapper();

      expect(
        wrapper.find("[data-testid='feature-info-popover']").exists(),
      ).toBe(false);
    });

    it("is rendered when the feature store has a selection", async () => {
      const wrapper = await createWrapper();
      getFeatureStoreState().hasSelectedFeatures = true;
      await nextTick();

      expect(
        wrapper.find("[data-testid='feature-info-popover']").exists(),
      ).toBe(true);
    });

    it("is not rendered in print mode even with a selection", async () => {
      getFeatureStoreState().hasSelectedFeatures = true;

      const wrapper = await createWrapper({ displayMode: "print" });

      expect(
        wrapper.find("[data-testid='feature-info-popover']").exists(),
      ).toBe(false);
    });

    it("resets the feature store and unmounts when the popover emits close", async () => {
      getFeatureStoreState().hasSelectedFeatures = true;
      const wrapper = await createWrapper();
      expect(
        wrapper.find("[data-testid='feature-info-popover']").exists(),
      ).toBe(true);

      wrapper.getComponent(FeatureInfoPopoverStub).vm.$emit("close");
      await nextTick();

      expect(getFeatureStoreState().$reset).toHaveBeenCalledOnce();
      expect(getFeatureStoreState().hasSelectedFeatures).toBe(false);
      expect(
        wrapper.find("[data-testid='feature-info-popover']").exists(),
      ).toBe(false);
    });

    it("shows the disabled notice instead of the popover when the flag is off", async () => {
      featureFlagControl.enableFeatureInfo = false;
      getFeatureStoreState().hasSelectedFeatures = true;

      const wrapper = await createWrapper();

      expect(
        wrapper.find("[data-testid='feature-info-popover']").exists(),
      ).toBe(false);
      expect(
        wrapper.find("[data-testid='feature-info-disabled']").exists(),
      ).toBe(true);
    });

    it("resets the feature store and unmounts when the disabled notice emits close", async () => {
      featureFlagControl.enableFeatureInfo = false;
      getFeatureStoreState().hasSelectedFeatures = true;
      const wrapper = await createWrapper();
      expect(
        wrapper.find("[data-testid='feature-info-disabled']").exists(),
      ).toBe(true);

      wrapper.getComponent(FeatureInfoDisabledStub).vm.$emit("close");
      await nextTick();

      expect(getFeatureStoreState().$reset).toHaveBeenCalledOnce();
      expect(getFeatureStoreState().hasSelectedFeatures).toBe(false);
      expect(
        wrapper.find("[data-testid='feature-info-disabled']").exists(),
      ).toBe(false);
    });

    it("shows nothing when the flag is off and no feature is selected", async () => {
      featureFlagControl.enableFeatureInfo = false;

      const wrapper = await createWrapper();

      expect(
        wrapper.find("[data-testid='feature-info-disabled']").exists(),
      ).toBe(false);
    });

    it("resets the feature store and unmounts the disabled notice on the next map click", async () => {
      featureFlagControl.enableFeatureInfo = false;
      getFeatureStoreState().hasSelectedFeatures = true;

      const wrapper = await createWrapper();
      expect(
        wrapper.find("[data-testid='feature-info-disabled']").exists(),
      ).toBe(true);

      wrapper.getComponent(MapModuleStub).vm.$emit("map-click", {
        coordinate: [2600000, 1200000],
        pixel: [10, 10],
        extent: [2599000, 1199000, 2601000, 1201000],
        viewportSize: [800, 600],
        vectorFeaturesPerLayer: {},
      });
      await nextTick();

      expect(getFeatureStoreState().$reset).toHaveBeenCalledOnce();
      expect(
        wrapper.find("[data-testid='feature-info-disabled']").exists(),
      ).toBe(false);
    });
  });

  describe("selected-features highlight layer", () => {
    const selectedFeature = {
      type: "Feature" as const,
      properties: { featureId: "feat-1", layerUuid: "layer-1" },
      geometry: { type: "Point", coordinates: [2600000, 1200000] },
    };

    function seedSelection(): void {
      getFeatureStoreState().hasSelectedFeatures = true;
      getFeatureStoreState().getFeaturesGeoJSON = {
        type: "FeatureCollection",
        features: [selectedFeature],
      };
    }

    function getMapLayersProp(
      wrapper: Awaited<ReturnType<typeof createWrapper>>,
    ) {
      return wrapper.getComponent(MapModuleStub).props("layers") as Array<{
        uuid: string;
        format: string;
        isSystemLayer?: boolean;
        [key: string]: unknown;
      }>;
    }

    it("appends a marked GeoJSON highlight layer (last) when a selection exists", async () => {
      seedSelection();

      const wrapper = await createWrapper();
      const layers = getMapLayersProp(wrapper);

      expect(layers).toHaveLength(6);
      const highlight = layers.at(-1)!;
      expect(highlight.format).toBe("GeoJSON");
      expect(highlight.isSystemLayer).toBe(true);

      const geoJsonData = highlight.geoJsonData as {
        type: string;
        features: unknown[];
        crs?: { properties: { name: string } };
      };
      expect(geoJsonData.type).toBe("FeatureCollection");
      expect(geoJsonData.features).toEqual([selectedFeature]);
      // the collection declares its capture projection so the GeoJSON
      // pipeline can reproject if the view projection differs
      expect(geoJsonData.crs?.properties?.name).toBeDefined();

      // styling covers all geometry types (values resolved from the design
      // tokens): circle for points, line for lines and polygon outlines,
      // fill for polygons
      const mapLibreStyle = highlight.mapLibreStyle as {
        layers: Array<{ type: string }>;
      };
      expect(mapLibreStyle.layers.map((layer) => layer.type)).toEqual([
        "circle",
        "fill",
        "line",
      ]);
    });

    it("gives the feature hovered in the list a thicker outline", async () => {
      seedSelection();

      const wrapper = await createWrapper();
      const mapLibreStyle = getMapLayersProp(wrapper).at(-1)!.mapLibreStyle as {
        layers: Array<{ type: string; paint: Record<string, unknown> }>;
      };

      // MapLibre "case": the hovered value first, then the normal value
      const lineWidth = mapLibreStyle.layers.find(
        (layer) => layer.type === "line",
      )!.paint["line-width"] as [string, unknown, number, number];
      expect(lineWidth.slice(0, 2)).toEqual(["case", ["get", "isHovered"]]);
      expect(lineWidth[2]).toBeGreaterThan(lineWidth[3]);
    });

    it("adds no highlight layer without a selection", async () => {
      const wrapper = await createWrapper();

      expect(getMapLayersProp(wrapper)).toHaveLength(5);
    });

    it("adds no highlight layer in print mode", async () => {
      seedSelection();

      const wrapper = await createWrapper({ displayMode: "print" });

      expect(getMapLayersProp(wrapper)).toHaveLength(5);
    });
  });

  it("passes source data to SourceToMapDataConverter", async () => {
    const wrapper = await createWrapper();

    const converter = wrapper.getComponent(SourceToMapDataConverterStub);

    expect(converter.props("sourceData")).toEqual(mockLayers);
    expect(converter.props("sourceBgLayer")).toEqual(mockBackgroundLayer);
  });

  it("passes computed layers to MapModule", async () => {
    const wrapper = await createWrapper(mockLayers);

    const map = wrapper.getComponent(MapModuleStub);
    const layers = map.props("layers");
    expect(layers).toHaveLength(5);

    expect(layers[0].opacity).toBe(1);
    expect(layers[1].opacity).toBe(0.5);
    expect(layers[2].opacity).toBe(1);
    expect(layers[3].opacity).toBe(1);
    expect(layers[4].opacity).toBe(0);
  });

  it("sets opacity directly on background layer", async () => {
    const wrapper = await createWrapper();

    const map = wrapper.getComponent(MapModuleStub);

    const layers = map.props("layers");

    expect(layers[0]).toBe(mockLayers[0]);
    expect(mockLayers[0]!.opacity).toBe(1);
  });

  it("emits update:compareRatio", async () => {
    const wrapper = await createWrapper();

    wrapper.getComponent(MapModuleStub).vm.$emit("update:compare-ratio", 42);

    expect(wrapper.emitted("update:compareRatio")).toEqual([[42]]);
  });

  it("removes a failed rendered layer with the shared cleanup", async () => {
    const cause = new Error("Archive is too large");
    const failure = new Error("KMZ initialization failed", { cause });
    const wrapper = await createWrapper();

    wrapper
      .getComponent(MapModuleStub)
      .vm.$emit("layerError", "layer-2", failure);

    expect(logError).toHaveBeenCalledWith({
      title: "Layer load failed",
      messages: ["layer-2", failure, cause],
    });
    expect(showLayerError).toHaveBeenCalledWith(null);
    expect(clearLayerDimensions).toHaveBeenCalledWith("layer-2");
    expect(clearWmsCapability).toHaveBeenCalledWith("layer-2");
    expect(clearImportOptions).toHaveBeenCalledWith("layer-2");
    expect(removeMapLayer).toHaveBeenCalledWith("layer-2");
    expect(clearLayerExpansion).toHaveBeenCalledWith("layer-2");
    expect(removeSourceLayer).toHaveBeenCalledWith("layer-2");
    expect(setBackground).not.toHaveBeenCalled();
  });

  it("tells the URL of the request that made the layer fail", async () => {
    const wrapper = await createWrapper();

    wrapper
      .getComponent(SourceToMapDataConverterStub)
      .vm.$emit(
        "layerError",
        "layer-2",
        new RequestError(
          "Unable to load required WMS capabilities",
          "https://wms.example.test?REQUEST=GetCapabilities",
        ),
      );

    expect(showLayerError).toHaveBeenCalledWith(
      "https://wms.example.test?REQUEST=GetCapabilities",
    );
  });

  it("logs a converter failure without a cause", async () => {
    const failure = new Error("Invalid KMZ");
    const wrapper = await createWrapper();

    wrapper
      .getComponent(SourceToMapDataConverterStub)
      .vm.$emit("layerError", "layer-2", failure);

    expect(logError).toHaveBeenCalledWith({
      title: "Layer load failed",
      messages: ["layer-2", failure],
    });
  });

  it("clears a failed rendered background", async () => {
    const wrapper = await createWrapper();

    wrapper
      .getComponent(MapModuleStub)
      .vm.$emit("layerError", "layer-1", new Error("Invalid background"));

    expect(setBackground).toHaveBeenCalledWith(null);
    expect(removeSourceLayer).not.toHaveBeenCalled();
    expect(showMapUnavailable).toHaveBeenCalled();
  });

  it("passes compare slider props", async () => {
    const clippedLayer = {
      uuid: "uuid",
      layerId: "id",
      displayName: "Layer",
    };

    const wrapper = await createWrapper({
      compareSliderActive: true,
      compareRatio: 35,
      compareSliderClippedLayer: clippedLayer,
      zoomOnlyCtrl: true,
      displayMode: "mobile",
    });

    const map = wrapper.getComponent(MapModuleStub);

    expect(map.props("compareSliderActive")).toBe(true);
    expect(map.props("compareRatio")).toBe(35);
    expect(map.props("compareSliderClippedLayer")).toEqual(clippedLayer);
    expect(map.props("zoomOnlyCtrl")).toBe(true);
    expect(map.props("displayMode")).toBe("mobile");
  });

  it("renders map-ui slot", async () => {
    const wrapper = await mountSuspended(BaseMapViewer, {
      global: {
        stubs: {
          ClientOnly: {
            template: "<div><slot /></div>",
          },
          MapModule: MapModuleStub,
          SourceToMapDataConverter: SourceToMapDataConverterStub,
          Toolbox: ToolboxStub,
        },
      },
      slots: {
        "map-ui": "<div id='slot-content'>Hello</div>",
      },
    });

    expect(wrapper.find("#slot-content").exists()).toBe(true);
  });

  it("renders context-menu-popup slot", async () => {
    const wrapper = await mountSuspended(BaseMapViewer, {
      global: {
        stubs: {
          ClientOnly: {
            template: "<div><slot /></div>",
          },
          MapModule: MapModuleStub,
          SourceToMapDataConverter: SourceToMapDataConverterStub,
          Toolbox: ToolboxStub,
        },
      },
      slots: {
        "context-menu-popup": `
          <template #default="{ foo }">
            <div id="popup">{{ foo }}</div>
          </template>
        `,
      },
    });

    expect(wrapper.find("#popup").text()).toBe("bar");
  });
});
