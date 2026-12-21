import type { AccordionItem } from "@nuxt/ui";
import type { FeatureData } from "@swissgeo/feature";

import { mockNuxtImport } from "@nuxt/test-utils/runtime";
import { LAYER_ERROR_FEATURE_ID, useFeaturesStore } from "@swissgeo/feature";
import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it } from "vitest";
import { defineComponent, h } from "vue";

import FeatureInfoLayerPage from "../featuresinfo/FeatureInfoLayerPage.vue";

type ItemWithPayload = AccordionItem & { featureData?: FeatureData };

mockNuxtImport("useI18n", () => () => ({
  t: (key: string, params?: Record<string, unknown>) =>
    `${key} ${String(params?.number ?? "")}`.trim(),
}));

/**
 * We stub UAccordion to avoid needing a Nuxt app for the real accordion, and
 * to avoid having to mock the functions within featureInfoContent.
 */
let itemsSeen: ItemWithPayload[] = [];

const UAccordionStub = defineComponent({
  name: "UAccordion",
  props: {
    items: { type: Array, required: true },
    type: { type: String, default: "single" },
    defaultValue: { type: Array, default: () => [] },
  },
  setup(props, { slots }) {
    return () => {
      itemsSeen = props.items as ItemWithPayload[];
      return h("div", { class: "accordion-stub" }, [
        ...(props.items as Array<{ label?: string; value?: string }>).map(
          (item, index) =>
            h(
              "div",
              {
                key: item.label ?? index,
                class: "accordion-item",
                "data-testid": "feature-info-accordion-item",
              },
              [
                slots.leading?.({
                  item,
                  index,
                  // UAccordion falls back to the index as value
                  open: props.defaultValue.includes(
                    item.value ?? String(index),
                  ),
                }),
                slots.default?.({ item, index }),
                slots.body?.({ item, index }),
              ],
            ),
        ),
      ]);
    };
  },
});

const FeatureInfoContentStub = defineComponent({
  name: "FeatureInfoContent",
  props: { featureData: { type: Object, required: true } },
  setup(props) {
    return () =>
      h(
        "div",
        { class: "content-stub", "data-testid": "feature-info-content" },
        props.featureData.featureId,
      );
  },
});

const UIconStub = defineComponent({
  name: "UIcon",
  props: { name: { type: String, required: true } },
  setup(props) {
    return () => h("i", { "data-testid": "chevron", "data-icon": props.name });
  },
});

function makeFeatureData(featureId: string): FeatureData {
  return {
    featureId,
    geometry: { type: "Point", coordinates: [2600000, 1200000] },
    content: { kind: "json", properties: { name: featureId } },
  };
}

function mountPage(featuresData: FeatureData[]) {
  return mount(FeatureInfoLayerPage, {
    props: { layerUuid: "layer-1", featuresData },
    global: {
      stubs: {
        UAccordion: UAccordionStub,
        FeatureInfoContent: FeatureInfoContentStub,
        UIcon: UIconStub,
      },
    },
  });
}

describe("FeatureInfoLayerPage.vue", () => {
  beforeEach(() => setActivePinia(createPinia()));

  it("marks the feature under the mouse as hovered, anywhere in its item", async () => {
    const featureStore = useFeaturesStore();
    const wrapper = mountPage([makeFeatureData("a"), makeFeatureData("b")]);
    const item = wrapper.findAll(".accordion-item")[1]!;
    const hovered = { layerUuid: "layer-1", featureId: "b" };

    // The item itself stands for its padding, between title and content
    for (const part of [
      item.get("[data-testid='chevron']"),
      item,
      item.get(".content-stub"),
    ]) {
      featureStore.setHoveredFeature(undefined);
      await part.trigger("pointerover", { pointerType: "mouse" });
      expect(featureStore.hoveredFeature).toEqual(hovered);
    }

    await wrapper.get(".accordion-stub").trigger("pointerleave");
    expect(featureStore.hoveredFeature).toBeUndefined();
  });

  it("marks nothing in the gap between two features", async () => {
    const featureStore = useFeaturesStore();
    const wrapper = mountPage([makeFeatureData("a"), makeFeatureData("b")]);
    featureStore.setHoveredFeature({ layerUuid: "layer-1", featureId: "a" });

    await wrapper
      .get(".accordion-stub")
      .trigger("pointerover", { pointerType: "mouse" });

    expect(featureStore.hoveredFeature).toBeUndefined();
  });

  it("marks nothing on a tap", async () => {
    const featureStore = useFeaturesStore();
    const wrapper = mountPage([makeFeatureData("a")]);

    await wrapper
      .get(".accordion-item")
      .trigger("pointerover", { pointerType: "touch" });

    expect(featureStore.hoveredFeature).toBeUndefined();
  });

  it("creates one accordion item per feature, carrying its payload", () => {
    const features = [makeFeatureData("a"), makeFeatureData("b")];
    mountPage(features);

    expect(itemsSeen).toHaveLength(2);
    expect(itemsSeen[0]!.featureData).toStrictEqual(features[0]);
    expect(itemsSeen[1]!.featureData).toStrictEqual(features[1]);
  });

  it("shows a failed layer without an accordion row", () => {
    const wrapper = mountPage([
      {
        featureId: LAYER_ERROR_FEATURE_ID,
        geometry: null,
        content: { kind: "unavailable" },
      },
    ]);

    expect(wrapper.find(".accordion-stub").exists()).toBe(false);
    expect(wrapper.get('[data-testid="feature-info-content"]').text()).toBe(
      LAYER_ERROR_FEATURE_ID,
    );
  });

  it("labels items with the feature label", () => {
    mountPage([
      { ...makeFeatureData("id-1"), label: "Bern" },
      { ...makeFeatureData("id-2"), label: "Thun" },
    ]);

    expect(itemsSeen.map((item) => item.label)).toEqual(["Bern", "Thun"]);
  });

  it("names a feature without a label by its number, never by its id", () => {
    mountPage([
      makeFeatureData("d9343919-00ba-4d69-94f8-fc06d7528cc8"),
      { ...makeFeatureData("id-2"), label: "" },
    ]);

    expect(itemsSeen.map((item) => item.label)).toEqual([
      "featureInfo.object 1",
      "featureInfo.object 2",
    ]);
  });

  it("opens a single feature at once", () => {
    const wrapper = mountPage([makeFeatureData("a")]);

    expect(
      wrapper.findComponent({ name: "UAccordion" }).props("defaultValue"),
    ).toEqual(["0"]);
  });

  it("starts with several features closed", () => {
    const wrapper = mountPage([makeFeatureData("a"), makeFeatureData("b")]);

    expect(
      wrapper.findComponent({ name: "UAccordion" }).props("defaultValue"),
    ).toEqual([]);
  });

  it("allows multiple items open at once (type=multiple)", () => {
    const wrapper = mountPage([makeFeatureData("a")]);

    expect(wrapper.findComponent({ name: "UAccordion" }).props("type")).toBe(
      "multiple",
    );
  });

  it("renders one FeatureInfoContent per item, fed with the right feature", () => {
    const wrapper = mountPage([
      makeFeatureData("first"),
      makeFeatureData("second"),
    ]);

    const contents = wrapper.findAll("[data-testid='feature-info-content']");
    expect(contents).toHaveLength(2);
    expect(contents[0]!.text()).toBe("first");
    expect(contents[1]!.text()).toBe("second");
  });

  it("rebuilds the items when the featuresData prop changes (new selection)", async () => {
    const wrapper = mountPage([
      makeFeatureData("old-1"),
      makeFeatureData("old-2"),
    ]);

    await wrapper.setProps({ featuresData: [makeFeatureData("new-1")] });

    expect(itemsSeen).toHaveLength(1);
    expect(itemsSeen[0]!.featureData!.featureId).toBe("new-1");
  });

  it("renders no items for an empty feature list", () => {
    const wrapper = mountPage([]);

    expect(
      wrapper.findAll("[data-testid='feature-info-accordion-item']"),
    ).toHaveLength(0);
    expect(
      wrapper.findAll("[data-testid='feature-info-content']"),
    ).toHaveLength(0);
  });

  it("points the chevron down on open items and right on closed ones", () => {
    const single = mountPage([makeFeatureData("a")]);
    const several = mountPage([makeFeatureData("a"), makeFeatureData("b")]);

    expect(single.find("[data-testid='chevron']").attributes("data-icon")).toBe(
      "i-lucide-chevron-down",
    );
    expect(
      several
        .findAll("[data-testid='chevron']")
        .map((icon) => icon.attributes("data-icon")),
    ).toEqual(["i-lucide-chevron-right", "i-lucide-chevron-right"]);
  });
});
