import { mockNuxtImport } from "@nuxt/test-utils/runtime";
import { mount } from "@vue/test-utils";
import ContextMenuPopupContent from "~/components/map/contextMenu/ContextMenuPopupContent.vue";
import { beforeEach, describe, expect, it, vi } from "vitest";

const cmsUrlMock = vi.hoisted(() => vi.fn((key: string) => `cms:${key}`));
const positionStore = vi.hoisted(() => ({ projection: "EPSG:2056" }));

vi.mock("vue-i18n", () => ({
  useI18n: () => ({ t: (key: string) => key }),
}));

vi.mock("@swissgeo/map", () => ({
  usePositionStore: () => positionStore,
}));

mockNuxtImport("useCmsUrl", () => {
  return () => ({ cmsUrl: cmsUrlMock });
});

const UTabsStub = {
  name: "UTabs",
  props: ["items", "color", "variant", "size", "unmountOnHide", "ui"],
  template: `<div data-testid="tabs"><slot name="position" /><slot name="share" /></div>`,
};

const UButtonStub = {
  name: "UButton",
  props: ["to", "variant", "size", "target", "ui"],
  template: `<button v-bind="$attrs"><slot /></button>`,
};

const stubs = {
  UTabs: UTabsStub,
  UButton: UButtonStub,
  MapContextMenuPopupPosition: {
    name: "MapContextMenuPopupPosition",
    props: ["coordinate", "projection"],
    template: `<div data-testid="position" />`,
  },
  MapContextMenuPopupShare: {
    name: "MapContextMenuPopupShare",
    template: `<div data-testid="share" />`,
  },
};

function mountContent(enabled = true) {
  return mount(ContextMenuPopupContent, {
    props: {
      coordinate: [2600000, 1200000],
      enabled,
    },
    global: { stubs },
  });
}

describe("ContextMenuPopupContent", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders the tabs and position data when enabled", () => {
    const wrapper = mountContent();

    expect(wrapper.getComponent(UTabsStub).props("items")).toEqual([
      { label: "map.contextMenuPopup.tabPosition", slot: "position" },
      {
        label: "map.contextMenuPopup.tabShare",
        slot: "share",
        disabled: true,
      },
    ]);
    expect(
      wrapper
        .getComponent({ name: "MapContextMenuPopupPosition" })
        .props("projection"),
    ).toBe("EPSG:2056");
    expect(
      wrapper
        .getComponent({ name: "MapContextMenuPopupPosition" })
        .props("coordinate"),
    ).toEqual([2600000, 1200000]);
  });

  it("renders the feature flag fallback when disabled", () => {
    const wrapper = mountContent(false);

    expect(wrapper.text()).toContain(
      "map.contextMenuPopup.featureFlag.notAvailable",
    );
    expect(wrapper.text()).toContain(
      "map.contextMenuPopup.featureFlag.workingOnIt",
    );
    expect(wrapper.find('[data-testid="tabs"]').exists()).toBe(false);
    expect(wrapper.getComponent({ name: "UButton" }).props("to")).toBe(
      "cms:toolbox.featureFlag.links.roadmap",
    );
    expect(cmsUrlMock).toHaveBeenCalledWith(
      "toolbox.featureFlag.links.roadmap",
    );
  });
});
