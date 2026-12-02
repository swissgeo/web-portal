import type { FeatureData } from "@swissgeo/feature";

import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h } from "vue";

import FeatureInfo from "../featuresinfo/FeatureInfo.vue";

type LayerItem = {
  value?: string;
  label?: string;
  featuresData?: FeatureData[];
};

let layerItemsSeen: LayerItem[] = [];

/**
 * Nuxt auto import doesn't allow to intercept UAccordion through a mock, so we use a stub instead
 */
const UAccordionStub = defineComponent({
  name: "UAccordion",
  props: {
    items: { type: Array, required: true },
    defaultValue: { type: Array, default: () => [] },
  },
  setup(props, { slots }) {
    return () => {
      layerItemsSeen = props.items as LayerItem[];
      return h(
        "div",
        { "data-testid": "feature-info-sections" },
        (props.items as LayerItem[]).map((item) =>
          h("div", { class: "accordion-item", "data-value": item.value }, [
            h("button", { type: "button" }, [
              slots.leading?.({
                item,
                open: props.defaultValue.includes(item.value),
              }),
              item.label ?? "",
            ]),
            props.defaultValue.includes(item.value)
              ? (slots.content?.({ item }) ?? [])
              : [],
          ]),
        ),
      );
    };
  },
});

const UIconStub = defineComponent({
  name: "UIcon",
  props: { name: { type: String, required: true } },
  setup(props) {
    return () => h("i", { "data-testid": "chevron", "data-icon": props.name });
  },
});

const FeatureInfoLayerPageStub = defineComponent({
  name: "FeatureInfoLayerPage",
  props: { featuresData: { type: Array, required: true } },
  setup(props) {
    return () =>
      h(
        "div",
        { class: "layer-page-stub", "data-testid": "feature-info-layer-page" },
        (props.featuresData as FeatureData[]).map((featureData) =>
          h(
            "div",
            { class: "feature", "data-testid": "feature-info-feature" },
            featureData.featureId,
          ),
        ),
      );
  },
});

vi.mock("@swissgeo/layers", () => ({
  useLayerStore: () => ({
    getLayer: vi.fn((uuid: string) => {
      if (uuid === "uuid-a") {
        return {
          info: { displayName: "Layer A" },
          humanId: "layer-a-human",
        };
      }
      if (uuid === "uuid-b") {
        return { info: {}, humanId: "layer-b-human" };
      }
      // unknown uuid: the store returns undefined in the real implementation
      return undefined;
    }),
  }),
}));

function makeFeatureData(featureId: string): FeatureData {
  return {
    featureId,
    geometry: { type: "Point", coordinates: [2600000, 1200000] },
    content: { kind: "json", properties: { name: featureId } },
  };
}

async function mountShell() {
  const { useFeaturesStore } = await import("@swissgeo/feature");
  const wrapper = mount(FeatureInfo, {
    global: {
      stubs: {
        UAccordion: UAccordionStub,
        UIcon: UIconStub,
        FeatureInfoLayerPage: FeatureInfoLayerPageStub,
      },
    },
  });
  return { wrapper, useFeaturesStore };
}

describe("FeatureInfo.vue", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setActivePinia(createPinia());
    layerItemsSeen = [];
  });

  it("builds one item per layer in the selection, keyed by layer uuid", async () => {
    const { wrapper } = await mountShell();
    const store = (await import("@swissgeo/feature")).useFeaturesStore();

    store.setSelection({
      "uuid-a": [makeFeatureData("a1")],
      "uuid-b": [makeFeatureData("b1")],
    });
    await wrapper.vm.$nextTick();

    expect(layerItemsSeen.map((item) => item.value)).toEqual([
      "uuid-a",
      "uuid-b",
    ]);
  });

  it("labels items with displayName, falling back to humanId then uuid", async () => {
    const { wrapper } = await mountShell();
    const store = (await import("@swissgeo/feature")).useFeaturesStore();

    store.setSelection({
      "uuid-a": [makeFeatureData("a1")], // displayName
      "uuid-b": [makeFeatureData("b1")], // humanId fallback
      "uuid-unknown": [makeFeatureData("u1")], // uuid fallback
    });
    await wrapper.vm.$nextTick();

    expect(layerItemsSeen.map((item) => item.label)).toEqual([
      "Layer A",
      "layer-b-human",
      "uuid-unknown",
    ]);
  });

  it("carries each layer's features to its layer page", async () => {
    const { wrapper } = await mountShell();
    const store = (await import("@swissgeo/feature")).useFeaturesStore();

    store.setSelection({
      "uuid-a": [makeFeatureData("a1")],
      "uuid-b": [makeFeatureData("b1"), makeFeatureData("b2")],
    });
    await wrapper.vm.$nextTick();

    const itemB = layerItemsSeen.find((item) => item.value === "uuid-b");
    expect(
      itemB!.featuresData!.map((featureData) => featureData.featureId),
    ).toEqual(["b1", "b2"]);
  });

  it("opens a single layer at once", async () => {
    const { useFeaturesStore } = await import("@swissgeo/feature");
    useFeaturesStore().setSelection({
      "uuid-a": [makeFeatureData("a1"), makeFeatureData("a2")],
    });
    const { wrapper } = await mountShell();

    const features = wrapper.findAll("[data-testid='feature-info-feature']");
    expect(features.map((feature) => feature.text())).toEqual(["a1", "a2"]);
    expect(
      wrapper.find("[data-testid='chevron']").attributes("data-icon"),
    ).toBe("i-lucide-chevron-down");
  });

  it("starts with several layers closed", async () => {
    const { useFeaturesStore } = await import("@swissgeo/feature");
    useFeaturesStore().setSelection({
      "uuid-a": [makeFeatureData("a1")],
      "uuid-b": [makeFeatureData("b1")],
    });
    const { wrapper } = await mountShell();

    expect(
      wrapper.findAll("[data-testid='feature-info-feature']"),
    ).toHaveLength(0);
    expect(
      wrapper
        .findAll("[data-testid='chevron']")
        .map((icon) => icon.attributes("data-icon")),
    ).toEqual(["i-lucide-chevron-right", "i-lucide-chevron-right"]);
  });

  it("renders nothing when the selection is empty", async () => {
    await mountShell();

    expect(layerItemsSeen).toHaveLength(0);
  });
});
