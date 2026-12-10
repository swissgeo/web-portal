import { mockNuxtImport } from "@nuxt/test-utils/runtime";
import { mount } from "@vue/test-utils";
import FeatureInfoDrawer from "~/components/featuresinfo/FeatureInfoDrawer.vue";
import { panelSnapPointKey } from "~/types/injectionKeys";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick, ref } from "vue";

const { sidebar } = await vi.hoisted(async () => {
  const { reactive } = await import("vue");
  return {
    sidebar: reactive({
      currentSidebar: "layerCart" as string | null,
      closeSidebar: vi.fn(),
    }),
  };
});

vi.mock("@swissgeo/skeleton", () => ({
  useSidebarStore: () => sidebar,
}));

mockNuxtImport("useI18n", () => () => ({ t: (key: string) => key }));

function mountDrawer(panelSnapPoint = ref<number | string | null>(1)) {
  return mount(FeatureInfoDrawer, {
    global: {
      provide: { [panelSnapPointKey]: panelSnapPoint },
      stubs: {
        ResponsivePanel: {
          name: "ResponsivePanel",
          props: { hasLargeTitle: Boolean },
          emits: ["close"],
          template: "<section><slot /></section>",
        },
        FeatureInfo: {
          name: "FeatureInfo",
          template: "<div data-testid='feature-info' />",
        },
        UIcon: true,
      },
    },
  });
}

describe("FeatureInfoDrawer", () => {
  beforeEach(() => {
    sidebar.currentSidebar = "layerCart";
    sidebar.closeSidebar.mockClear();
  });

  it("closes the map panel and opens at its own height", () => {
    const panelSnapPoint = ref<number | string | null>(1);
    mountDrawer(panelSnapPoint);

    expect(sidebar.closeSidebar).toHaveBeenCalled();
    expect(panelSnapPoint.value).toBeNull();
  });

  it("shows the large title from Figma", () => {
    const wrapper = mountDrawer();

    expect(
      wrapper.findComponent({ name: "ResponsivePanel" }).props("hasLargeTitle"),
    ).toBe(true);
  });

  it("closes itself when a map panel opens", async () => {
    sidebar.currentSidebar = null;
    const wrapper = mountDrawer();

    sidebar.currentSidebar = "layerCart";
    await nextTick();

    expect(wrapper.emitted("close")).toHaveLength(1);
  });
});
