import type { Map as OlMap } from "ol";
import type { Polygon as OlPolygon } from "ol/geom";
import type * as OlPolygonModule from "ol/geom/Polygon";

import { mount } from "@vue/test-utils";
import { Feature } from "ol";
import { Circle, Point } from "ol/geom";
import { fromCircle } from "ol/geom/Polygon";
import VectorLayer from "ol/layer/Vector";
import VectorSource from "ol/source/Vector";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, nextTick, ref } from "vue";

import type { MapClickEvent } from "@/types";

import {
  circleToPolygon,
  useMapClickEvent,
} from "../useMapClickEvent.composable";
import { createFakeOlMap } from "./__mocks__/composables";

// Partial mock: keep OL's real fromCircle implementation (so conversion
// behavior stays intact) but wrap it in a spy to assert we delegate to it.
vi.mock("ol/geom/Polygon", async (importOriginal) => {
  const actual = await importOriginal<typeof OlPolygonModule>();
  return { ...actual, fromCircle: vi.fn(actual.fromCircle) };
});

const IDENTIFY_TOLERANCE_PX = 10;
const CIRCLE_POLYGON_SEGMENTS = 64;

const CLICK_COORDINATE: [number, number] = [2600000, 1200000];
const CLICK_PIXEL: [number, number] = [100, 200];

function makePointFeature(x: number, y: number): Feature {
  return new Feature({ geometry: new Point([x, y]) });
}

function makeCircleFeature(
  centerX: number,
  centerY: number,
  radius: number,
): Feature {
  return new Feature({ geometry: new Circle([centerX, centerY], radius) });
}

function makeVectorLayer(
  overrides: {
    uuid?: string;
    features?: Feature[];
    withSource?: boolean;
  } = {},
): VectorLayer {
  const { uuid, features = [], withSource = true } = overrides;
  const layer = new VectorLayer({
    source: withSource ? new VectorSource({ features }) : undefined,
  });
  if (uuid !== undefined) {
    layer.set("uuid", uuid);
  }
  return layer;
}

function setup(
  options: {
    resolution?: number | undefined;
    size?: [number, number] | undefined;
    layers?: unknown[];
  } = {},
) {
  // explicit undefined must survive (early-return paths), so default via
  // key presence rather than destructuring defaults
  const resolution = "resolution" in options ? options.resolution : 1;
  const size = "size" in options ? options.size : [800, 600];
  const layers = options.layers ?? [];
  const onClick = vi.fn();

  const { fakeMap, layers: mapLayers } = createFakeOlMap({
    view: { getResolution: vi.fn(() => resolution) },
    map: { getSize: vi.fn(() => size) },
  });
  mapLayers.push(...layers);

  const mapRef = ref<OlMap | undefined>(fakeMap as unknown as OlMap);

  const TestComponent = defineComponent({
    setup() {
      useMapClickEvent(onClick);
      return {};
    },
    template: "<div />",
  });

  const wrapper = mount(TestComponent, {
    global: {
      provide: { olMap: mapRef },
    },
  });

  const getSingleClickHandler = () =>
    fakeMap.on.mock.calls.find(([evt]) => evt === "singleclick")?.[1] as
      | ((_olEvent: { coordinate: number[]; pixel: number[] }) => void)
      | undefined;

  const fireClick = (
    coordinate: [number, number] = CLICK_COORDINATE,
    pixel: [number, number] = CLICK_PIXEL,
  ) => {
    const handler = getSingleClickHandler();
    expect(handler).toBeInstanceOf(Function);
    handler!({ coordinate, pixel });
  };

  return {
    wrapper,
    mapRef,
    fakeMap,
    onClick,
    fireClick,
    getSingleClickHandler,
  };
}

describe("useMapClickEvent", () => {
  describe("listener lifecycle", () => {
    it("registers a singleclick handler on the injected map", () => {
      const { fakeMap } = setup();

      expect(fakeMap.on).toHaveBeenCalledWith(
        "singleclick",
        expect.any(Function),
      );
    });

    it("does not register anything while the map is not available", () => {
      const onClick = vi.fn();

      const TestComponent = defineComponent({
        setup() {
          useMapClickEvent(onClick);
          return {};
        },
        template: "<div />",
      });

      mount(TestComponent, {
        global: { provide: { olMap: ref(undefined) } },
      });

      expect(onClick).not.toHaveBeenCalled();
    });

    it("unregisters the handler on unmount", () => {
      const { wrapper, fakeMap, getSingleClickHandler } = setup();
      const handler = getSingleClickHandler();

      wrapper.unmount();

      expect(fakeMap.un).toHaveBeenCalledWith("singleclick", handler);
    });

    it("cleans up the previous map and re-registers when the map instance changes", async () => {
      const { wrapper, mapRef, fakeMap, getSingleClickHandler } = setup();
      const firstHandler = getSingleClickHandler();

      const { fakeMap: secondFakeMap } = createFakeOlMap({
        view: { getResolution: vi.fn(() => 1) },
      });
      mapRef.value = secondFakeMap as unknown as OlMap;
      await nextTick();

      expect(fakeMap.un).toHaveBeenCalledWith("singleclick", firstHandler);
      expect(secondFakeMap.on).toHaveBeenCalledWith(
        "singleclick",
        expect.any(Function),
      );

      const secondHandler = secondFakeMap.on.mock.calls.find(
        ([evt]) => evt === "singleclick",
      )?.[1];

      wrapper.unmount();

      expect(secondFakeMap.un).toHaveBeenCalledWith(
        "singleclick",
        secondHandler,
      );
    });
  });

  describe("pointer cursor", () => {
    function setupCursor(
      isOverFeature: boolean,
      canSelectFeatures?: () => boolean,
    ) {
      const viewport = document.createElement("div");
      const hasFeatureAtPixel = vi.fn(
        (_pixel: unknown, _options: unknown) => isOverFeature,
      );
      const { fakeMap } = createFakeOlMap({
        map: {
          getViewport: vi.fn(() => viewport),
          hasFeatureAtPixel,
        },
      });
      mount(
        defineComponent({
          setup() {
            useMapClickEvent(vi.fn(), canSelectFeatures);
            return {};
          },
          template: "<div />",
        }),
        { global: { provide: { olMap: ref(fakeMap as unknown as OlMap) } } },
      );
      const movePointer = (dragging = false) =>
        (
          fakeMap.on.mock.calls.find(([evt]) => evt === "pointermove")![1] as (
            _olEvent: unknown,
          ) => void
        )({ pixel: CLICK_PIXEL, dragging });
      return { hasFeatureAtPixel, viewport, movePointer };
    }

    it("shows a pointer over a feature", () => {
      const { hasFeatureAtPixel, viewport, movePointer } = setupCursor(true);

      movePointer();

      expect(viewport.style.cursor).toBe("pointer");
      // Only vector layers have features in the browser, and a click ignores
      // the ones without a uuid, for example the position marker
      const { layerFilter } = hasFeatureAtPixel.mock.calls[0]![1] as {
        layerFilter: (_layer: unknown) => boolean;
      };
      expect(layerFilter(makeVectorLayer({ uuid: "layer-1" }))).toBe(true);
      expect(layerFilter(makeVectorLayer())).toBe(false);
      expect(layerFilter({ get: () => "layer-1", getSource: () => ({}) })).toBe(
        false,
      );
    });

    it("shows no pointer while a click selects nothing, and removes a shown one", () => {
      let canSelect = true;
      const { viewport, movePointer } = setupCursor(true, () => canSelect);
      movePointer();
      expect(viewport.style.cursor).toBe("pointer");

      canSelect = false;
      movePointer();
      expect(viewport.style.cursor).toBe("");
    });

    it("keeps a cursor that something else has set", () => {
      const { viewport, movePointer } = setupCursor(false);
      viewport.style.cursor = "help";

      movePointer();

      expect(viewport.style.cursor).toBe("help");
    });

    it("shows the default cursor beside a feature and while dragging", () => {
      const { viewport, movePointer } = setupCursor(false);
      movePointer();
      expect(viewport.style.cursor).toBe("");

      const over = setupCursor(true);
      over.movePointer(true);
      expect(over.viewport.style.cursor).toBe("");
    });
  });

  describe("click payload", () => {
    it("builds a 10px extent box around the click coordinate using the view resolution", () => {
      const { onClick, fireClick } = setup({ resolution: 2 });

      fireClick();

      expect(onClick).toHaveBeenCalledTimes(1);
      const halfBox = IDENTIFY_TOLERANCE_PX * 2;
      const [x, y] = CLICK_COORDINATE;
      expect(onClick).toHaveBeenCalledWith(
        expect.objectContaining({
          extent: [x - halfBox, y - halfBox, x + halfBox, y + halfBox],
        }),
      );
    });

    it("passes coordinate, pixel and viewport size through", () => {
      const { onClick, fireClick } = setup({ size: [1024, 768] });

      fireClick([2600001, 1199999], [42, 24]);

      expect(onClick).toHaveBeenCalledWith(
        expect.objectContaining({
          coordinate: [2600001, 1199999],
          pixel: [42, 24],
          viewportSize: [1024, 768],
        }),
      );
    });

    it("falls back to a [0, 0] viewport size when the map has no size yet", () => {
      const { onClick, fireClick } = setup({ size: undefined });

      fireClick();

      expect(onClick).toHaveBeenCalledWith(
        expect.objectContaining({ viewportSize: [0, 0] }),
      );
    });

    it("does not emit when the view has no resolution yet", () => {
      const { onClick, fireClick } = setup({ resolution: undefined });

      fireClick();

      expect(onClick).not.toHaveBeenCalled();
    });

    it("does not emit from a stale handler once the map has been cleared", async () => {
      const { wrapper, mapRef, onClick, fireClick } = setup();

      mapRef.value = undefined;
      await nextTick();
      fireClick();

      expect(onClick).not.toHaveBeenCalled();
      wrapper.unmount();
    });
  });

  describe("circleToPolygon", () => {
    const CIRCLE_RADIUS = 500;

    beforeEach(() => {
      vi.mocked(fromCircle).mockClear();
    });

    it("returns non-circle features untouched (same instance)", () => {
      const point = makePointFeature(2600000, 1200000);

      expect(circleToPolygon(point)).toBe(point);
      expect(fromCircle).not.toHaveBeenCalled();
    });

    it("converts a circle geometry into a closed 64-sided polygon approximation", () => {
      const circle = makeCircleFeature(
        CLICK_COORDINATE[0],
        CLICK_COORDINATE[1],
        CIRCLE_RADIUS,
      );

      const converted = circleToPolygon(circle);

      const geometry = converted.getGeometry();
      expect(geometry?.getType()).toBe("Polygon");

      const ring = (geometry as OlPolygon).getCoordinates()[0] as [
        number,
        number,
      ][];
      expect(ring).toHaveLength(CIRCLE_POLYGON_SEGMENTS + 1);
      // closed ring: last vertex repeats the first
      expect(ring.at(-1)).toEqual(ring[0]);
      // every vertex sits on the original circle
      for (const [x, y] of ring) {
        expect(
          Math.hypot(x - CLICK_COORDINATE[0], y - CLICK_COORDINATE[1]),
        ).toBeCloseTo(CIRCLE_RADIUS, 6);
      }
    });

    it("delegates to ol's fromCircle with the circle geometry and segment count", () => {
      const circle = makeCircleFeature(
        CLICK_COORDINATE[0],
        CLICK_COORDINATE[1],
        CIRCLE_RADIUS,
      );

      circleToPolygon(circle);

      expect(fromCircle).toHaveBeenCalledTimes(1);
      expect(fromCircle).toHaveBeenCalledWith(
        circle.getGeometry(),
        CIRCLE_POLYGON_SEGMENTS,
      );
    });

    it("does not mutate the original circle feature", () => {
      const circle = makeCircleFeature(
        CLICK_COORDINATE[0],
        CLICK_COORDINATE[1],
        CIRCLE_RADIUS,
      );

      circleToPolygon(circle);

      expect(circle.getGeometry()?.getType()).toBe("Circle");
    });

    it("preserves the feature's properties on the converted clone", () => {
      const circle = makeCircleFeature(
        CLICK_COORDINATE[0],
        CLICK_COORDINATE[1],
        CIRCLE_RADIUS,
      );
      circle.setProperties({ sg_title: "test zone" });

      const converted = circleToPolygon(circle);

      expect(converted).not.toBe(circle);
      expect(converted.get("sg_title")).toBe("test zone");
    });
  });

  describe("vector hit-test", () => {
    it("collects features within the extent as GeoJSON, keyed by layer uuid", () => {
      const inside = makePointFeature(2600000, 1200000);
      const farOutside = makePointFeature(2650000, 1250000);
      const otherLayerFeature = makePointFeature(2600005, 1200005);

      const { onClick, fireClick } = setup({
        layers: [
          makeVectorLayer({ uuid: "uuid-a", features: [inside, farOutside] }),
          makeVectorLayer({
            uuid: "uuid-b",
            features: [otherLayerFeature],
          }),
          // skipped: not a vector layer
          { get: () => "uuid-c" },
          // skipped: vector layer without uuid
          makeVectorLayer({ features: [makePointFeature(2600000, 1200000)] }),
          // skipped: vector layer without source
          makeVectorLayer({ uuid: "uuid-d", withSource: false }),
        ],
      });

      fireClick();

      const event = onClick.mock.calls[0]![0] as MapClickEvent;
      expect(Object.keys(event.vectorFeaturesPerLayer).sort()).toEqual([
        "uuid-a",
        "uuid-b",
      ]);

      const layerAFeatures = event.vectorFeaturesPerLayer["uuid-a"]!;
      expect(layerAFeatures).toHaveLength(1);
      expect(layerAFeatures[0]!.geometry).toEqual({
        type: "Point",
        coordinates: [2600000, 1200000],
      });

      const layerBFeatures = event.vectorFeaturesPerLayer["uuid-b"]!;
      expect(layerBFeatures).toHaveLength(1);
      expect(layerBFeatures[0]!.geometry).toEqual({
        type: "Point",
        coordinates: [2600005, 1200005],
      });
    });

    it("omits layers whose features all fall outside the click extent", () => {
      const { onClick, fireClick } = setup({
        layers: [
          makeVectorLayer({
            uuid: "uuid-far",
            features: [makePointFeature(2650000, 1250000)],
          }),
        ],
      });

      fireClick();

      const event = onClick.mock.calls[0]![0] as MapClickEvent;
      expect(event.vectorFeaturesPerLayer).toEqual({});
    });

    it("serializes clicked circle features as polygons, not empty geometry collections", () => {
      // regression guard: OL's GeoJSON writer silently turns ol.geom.Circle
      // into { type: "GeometryCollection", geometries: [] }, which rendered
      // no highlight at all
      const circle = makeCircleFeature(
        CLICK_COORDINATE[0],
        CLICK_COORDINATE[1],
        100,
      );
      const { onClick, fireClick } = setup({
        layers: [makeVectorLayer({ uuid: "uuid-circle", features: [circle] })],
      });
      vi.mocked(fromCircle).mockClear();

      fireClick();

      const event = onClick.mock.calls[0]![0] as MapClickEvent;
      const geometry = event.vectorFeaturesPerLayer["uuid-circle"]![0]!
        .geometry as unknown as { type: string; coordinates: number[][][] };
      expect(geometry.type).toBe("Polygon");
      const ring = geometry.coordinates[0]!;
      expect(ring).toHaveLength(CIRCLE_POLYGON_SEGMENTS + 1);
      expect(ring.at(-1)).toEqual(ring[0]);
    });

    it("routes clicked circle features through fromCircle", () => {
      const circle = makeCircleFeature(
        CLICK_COORDINATE[0],
        CLICK_COORDINATE[1],
        100,
      );
      const { fireClick } = setup({
        layers: [makeVectorLayer({ uuid: "uuid-circle", features: [circle] })],
      });
      vi.mocked(fromCircle).mockClear();

      fireClick();

      expect(fromCircle).toHaveBeenCalledTimes(1);
      expect(fromCircle).toHaveBeenCalledWith(
        circle.getGeometry(),
        CIRCLE_POLYGON_SEGMENTS,
      );
    });

    describe("system layers handling)", () => {
      it("skips layers flagged with the isSystemLayer marker", () => {
        // e.g. the selected-features highlight layer: real features inside the
        // extent, but app-internal — must not be identifiable
        const systemLayer = makeVectorLayer({
          uuid: "uuid-system",
          features: [makePointFeature(2600000, 1200000)],
        });
        systemLayer.set("isSystemLayer", true);

        const { onClick, fireClick } = setup({
          layers: [
            systemLayer,
            makeVectorLayer({
              uuid: "uuid-normal",
              features: [makePointFeature(2600005, 1200005)],
            }),
          ],
        });

        fireClick();

        const event = onClick.mock.calls[0]![0] as MapClickEvent;
        expect(event.vectorFeaturesPerLayer).not.toHaveProperty("uuid-system");
        expect(Object.keys(event.vectorFeaturesPerLayer)).toEqual([
          "uuid-normal",
        ]);
      });

      it("explicitly unmarked layers are never skipped (isSystemLayer === false)", () => {
        const layer = makeVectorLayer({
          uuid: "uuid-explicit-false",
          features: [makePointFeature(2600000, 1200000)],
        });
        layer.set("isSystemLayer", false);

        const { onClick, fireClick } = setup({ layers: [layer] });

        fireClick();

        const event = onClick.mock.calls[0]![0] as MapClickEvent;
        expect(Object.keys(event.vectorFeaturesPerLayer)).toEqual([
          "uuid-explicit-false",
        ]);
      });
    });
  });
});
