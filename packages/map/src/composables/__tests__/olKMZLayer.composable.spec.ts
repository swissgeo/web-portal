import type * as fflate from "fflate";

import { mount } from "@vue/test-utils";
import { zipSync } from "fflate";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, nextTick, ref } from "vue";

import type { KMZLayer } from "@/types";

import {
  clearAddLayerToMapMocks,
  mockPositionStore,
  useAddLayerToMapSpy,
} from "./__mocks__/composables";

vi.mock("@/composables/useAddLayerToMap.composable", () => ({
  default: useAddLayerToMapSpy,
}));
vi.mock("@/stores/position", () => ({
  default: vi.fn(() => mockPositionStore),
}));
vi.mock("@swissgeo/log", () => ({
  default: { debug: vi.fn(), error: vi.fn(), warn: vi.fn() },
  LogPreDefinedColor: new Proxy({}, { get: (_t, p) => String(p) }),
}));
vi.mock("@swissgeo/shared", async (importOriginal) => ({
  ...(await importOriginal()),
  createDrawingFeatureStyleFunction: vi.fn((style: unknown) => style),
  createTextFeatureStyle: vi.fn(() => ({})),
  EPSG_4326_WGS84: "EPSG:4326",
  isDrawingFeature: vi.fn(() => false),
  parseBoolean: vi.fn((val: unknown) => val === "true" || val === true),
}));

vi.mock("fflate", async (importOriginal) => {
  const actual = await importOriginal<typeof fflate>();
  return { ...actual, unzip: vi.fn(actual.unzip) };
});

vi.mock("ol/proj/proj4", () => ({
  register: vi.fn(),
}));

vi.mock("proj4", () => ({
  default: vi.fn(),
}));

const { MockKML, mockReadFeatures } = vi.hoisted(() => {
  const mockReadFeatures = vi.fn(() => []);
  class MockKML {
    readFeatures = mockReadFeatures;
    constructor(_config?: unknown) {}
  }
  return { MockKML, mockReadFeatures };
});

vi.mock("ol/format/KML", () => ({
  default: MockKML,
}));

vi.mock("ol/layer/Vector", () => ({
  default: vi.fn(function MockVectorLayer(_config: Record<string, unknown>) {
    return {
      setSource: vi.fn(),
      setVisible: vi.fn(),
      setZIndex: vi.fn(),
      setOpacity: vi.fn(),
    };
  }),
}));

vi.mock("ol/source/Vector", () => ({
  default: vi.fn(function MockVectorSource(config: Record<string, unknown>) {
    return { ...config };
  }),
}));

import useOlKMZLayer, { MAX_KMZ_ENTRIES } from "../olKMZLayer.composable";

const onError = vi.fn();

function makeKMZLayer(overrides: Partial<KMZLayer> = {}): KMZLayer {
  return {
    format: "KMZ",
    layerId: "test-kmz",
    uuid: "uuid-kmz",
    opacity: 1,
    isVisible: true,
    zIndex: 5,
    data: zipSync({ "doc.kml": new TextEncoder().encode("<kml></kml>") }),
    ...overrides,
  };
}

describe("useOlKMZLayer", () => {
  beforeEach(() => {
    clearAddLayerToMapMocks();
    mockReadFeatures.mockClear();
    onError.mockClear();
  });
  it("creates a VectorLayer and calls addLayerToMap", async () => {
    const layer = ref(makeKMZLayer());
    const olMap = ref(undefined);

    const TestComponent = defineComponent({
      setup() {
        useOlKMZLayer(layer, olMap, onError);
      },
      template: "<div />",
    });

    mount(TestComponent);
    await nextTick();

    expect(useAddLayerToMapSpy).toHaveBeenCalled();
  });

  it("unzips KMZ and parses KML features", async () => {
    const { unzip } = await import("fflate");
    const layer = ref(makeKMZLayer());

    const TestComponent = defineComponent({
      setup() {
        useOlKMZLayer(layer, ref(undefined), onError);
      },
      template: "<div />",
    });

    mount(TestComponent);
    await nextTick();

    expect(unzip).toHaveBeenCalled();
  });

  it("registers proj4", async () => {
    const { register } = await import("ol/proj/proj4");
    const layer = ref(makeKMZLayer());

    const TestComponent = defineComponent({
      setup() {
        useOlKMZLayer(layer, ref(undefined), onError);
      },
      template: "<div />",
    });

    mount(TestComponent);
    await vi.waitFor(() => {
      expect(register).toHaveBeenCalled();
    });
  });

  it("replaces icon references with blob URLs", async () => {
    const createObjectURLSpy = vi.spyOn(URL, "createObjectURL");
    createObjectURLSpy.mockReturnValue("blob:http://localhost/fake-url");

    const mockKmlContent =
      "<kml><Placemark><styleUrl>icons/test.png</styleUrl></Placemark></kml>";
    const layer = ref(
      makeKMZLayer({
        data: zipSync({
          "doc.kml": new TextEncoder().encode(mockKmlContent),
          "icons/test.png": new Uint8Array([1, 2, 3]),
        }),
      }),
    );

    const TestComponent = defineComponent({
      setup() {
        useOlKMZLayer(layer, ref(undefined), onError);
      },
      template: "<div />",
    });

    mount(TestComponent);
    await vi.waitFor(() => {
      expect(createObjectURLSpy).toHaveBeenCalled();
    });

    createObjectURLSpy.mockRestore();
  });

  it("converts a non-Error initialization failure", async () => {
    mockReadFeatures.mockImplementationOnce(() => {
      // External libraries can throw values that are not Error objects.
      // eslint-disable-next-line @typescript-eslint/only-throw-error
      throw "Invalid KML";
    });
    const layer = ref(makeKMZLayer());
    const TestComponent = defineComponent({
      setup() {
        useOlKMZLayer(layer, ref(undefined), onError);
      },
      template: "<div />",
    });

    mount(TestComponent);
    await vi.waitFor(() => {
      expect(onError).toHaveBeenCalledWith(new Error("Invalid KML"));
    });
  });

  it("refuses a zip bomb before unzipping it", async () => {
    // 2MB of zeros compress to a few KB
    const layer = ref(
      makeKMZLayer({
        data: zipSync({ "doc.kml": new Uint8Array(2 * 1024 * 1024) }),
      }),
    );
    const TestComponent = defineComponent({
      setup() {
        useOlKMZLayer(layer, ref(undefined), onError, 1);
      },
      template: "<div />",
    });

    mount(TestComponent);
    await vi.waitFor(() => {
      expect(onError).toHaveBeenCalledWith(
        expect.objectContaining({
          message: expect.stringContaining("KMZ archive too large"),
        }),
      );
    });
    expect(mockReadFeatures).not.toHaveBeenCalled();
  });

  it("refuses an uncompressed entry that declares a size of 0", async () => {
    const data = zipSync(
      { "doc.kml": new Uint8Array(2 * 1024 * 1024) },
      { level: 0 },
    );
    // The declared size in the central directory of the archive
    const view = new DataView(data.buffer);
    view.setUint32(view.getUint32(data.length - 6, true) + 24, 0, true);
    const layer = ref(makeKMZLayer({ data }));
    const TestComponent = defineComponent({
      setup() {
        useOlKMZLayer(layer, ref(undefined), onError, 1);
      },
      template: "<div />",
    });

    mount(TestComponent);
    await vi.waitFor(() => {
      expect(onError).toHaveBeenCalledWith(
        expect.objectContaining({
          message: expect.stringContaining("KMZ archive too large"),
        }),
      );
    });
    expect(mockReadFeatures).not.toHaveBeenCalled();
  });

  it("refuses a KMZ with too many files", async () => {
    const files: Record<string, Uint8Array> = {
      "doc.kml": new TextEncoder().encode("<kml></kml>"),
    };
    for (let i = 0; i < MAX_KMZ_ENTRIES; i++) {
      files[`icons/${i}.png`] = new Uint8Array([1]);
    }
    const layer = ref(makeKMZLayer({ data: zipSync(files) }));
    const TestComponent = defineComponent({
      setup() {
        useOlKMZLayer(layer, ref(undefined), onError);
      },
      template: "<div />",
    });

    mount(TestComponent);
    await vi.waitFor(() => {
      expect(onError).toHaveBeenCalledWith(
        expect.objectContaining({
          message: expect.stringContaining("KMZ archive has too many files"),
        }),
      );
    });
    expect(mockReadFeatures).not.toHaveBeenCalled();
  });
});
