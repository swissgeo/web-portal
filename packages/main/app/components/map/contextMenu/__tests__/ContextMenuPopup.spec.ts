import { mockNuxtImport } from "@nuxt/test-utils/runtime";
import { mount } from "@vue/test-utils";
import ContextMenuPopup from "~/components/map/contextMenu/ContextMenuPopup.vue";
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ enabled: true }));
const closeMock = vi.hoisted(() => vi.fn());
const cmsUrlMock = vi.hoisted(() => vi.fn((key: string) => `cms:${key}`));
const positionStore = vi.hoisted(() => ({ projection: "EPSG:2056" }));

vi.mock("vue-i18n", () => ({
  useI18n: () => ({ t: (key: string) => key }),
}));

vi.mock("@swissgeo/map", () => ({
  usePositionStore: () => positionStore,
}));

mockNuxtImport("useFeatureFlags", () => {
  return () => ({ isEnabled: () => state.enabled });
});

mockNuxtImport("useCmsUrl", () => {
  return () => ({ cmsUrl: cmsUrlMock });
});

const UAlertStub = {
  name: "UAlert",
  props: ["title", "color", "variant", "close", "ui"],
  emits: ["update:open"],
  template: `<div data-testid="alert"><slot name="description" /></div>`,
};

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
  UAlert: UAlertStub,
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

function mountPopup(isVisible = true) {
  return mount(ContextMenuPopup, {
    props: {
      coordinate: [2600000, 1200000],
      isVisible,
      close: closeMock,
    },
    global: { stubs },
  });
}

describe("ContextMenuPopup", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.enabled = true;
  });

  it("renders the position popup, pin, and tabs when enabled", () => {
    const wrapper = mountPopup();

    expect(wrapper.find('[data-testid="alert"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="context-menu-pin"]').exists()).toBe(
      true,
    );
    expect(wrapper.getComponent(UTabsStub).props("items")).toEqual([
      { label: "map.contextMenuPopup.tabPosition", slot: "position" },
      {
        label: "map.contextMenuPopup.tabShare",
        slot: "share",
        disabled: true,
      },
    ]);
    expect(wrapper.getComponent({ name: "UAlert" }).props("title")).toBe(
      "map.contextMenuPopup.title",
    );
    expect(
      wrapper
        .getComponent({ name: "MapContextMenuPopupPosition" })
        .props("projection"),
    ).toBe("EPSG:2056");
    expect(wrapper.getComponent({ name: "UAlert" }).props("close")).toEqual({
      color: "primary",
      variant: "ghost",
      size: "xs",
      square: true,
    });
  });

  it("delegates close events from the popup", () => {
    const wrapper = mountPopup();

    wrapper.getComponent({ name: "UAlert" }).vm.$emit("update:open");

    expect(closeMock).toHaveBeenCalledOnce();
  });

  it("hides the popup when not visible", () => {
    const wrapper = mountPopup(false);

    expect(
      wrapper.get('[data-testid="context-menu-popup"]').attributes("style"),
    ).toContain("display: none");
  });

  it("renders the feature flag fallback when disabled", () => {
    state.enabled = false;
    const wrapper = mountPopup();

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
