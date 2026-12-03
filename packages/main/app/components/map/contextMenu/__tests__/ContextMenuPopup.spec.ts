import { mockNuxtImport } from "@nuxt/test-utils/runtime";
import { enableAutoUnmount, mount } from "@vue/test-utils";
import ContextMenuPopup from "~/components/map/contextMenu/ContextMenuPopup.vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";

enableAutoUnmount(afterEach);

const state = vi.hoisted(() => ({ enabled: true }));
const closeMock = vi.hoisted(() => vi.fn());
const resetFeaturesMock = vi.hoisted(() => vi.fn());
const { isDesktop } = await vi.hoisted(async () => {
  const { ref } = await import("vue");
  return { isDesktop: ref(true) };
});
const { sidebar } = await vi.hoisted(async () => {
  const { reactive } = await import("vue");
  return {
    sidebar: reactive({
      currentSidebar: null as string | null,
      closeSidebar: vi.fn(),
    }),
  };
});

vi.mock("vue-i18n", () => ({
  useI18n: () => ({ t: (key: string) => key }),
}));

vi.mock("@swissgeo/skeleton", () => ({
  useSidebarStore: () => sidebar,
}));

vi.mock("@swissgeo/feature", () => ({
  useFeaturesStore: () => ({ $reset: resetFeaturesMock }),
}));

mockNuxtImport("useFeatureFlags", () => {
  return () => ({ isEnabled: () => state.enabled });
});

mockNuxtImport("useIsDesktop", () => () => isDesktop);

const UAlertStub = {
  name: "UAlert",
  props: ["title", "color", "variant", "close", "ui"],
  emits: ["update:open"],
  template: `<div v-bind="$attrs"><slot name="description" /></div>`,
};

const ResponsivePanelStub = {
  name: "ResponsivePanel",
  props: {
    title: String,
    closeLabel: String,
    expandLabel: String,
    collapseLabel: String,
    isVisible: Boolean,
    hasCloseButton: Boolean,
  },
  emits: ["close"],
  template: `<section data-testid="responsive-panel"><slot /></section>`,
};

const ContextMenuPopupContentStub = {
  name: "ContextMenuPopupContent",
  props: ["coordinate", "enabled"],
  template: `<div data-testid="content" />`,
};

const stubs = {
  UAlert: UAlertStub,
  ResponsivePanel: ResponsivePanelStub,
  ContextMenuPopupContent: ContextMenuPopupContentStub,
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
    isDesktop.value = true;
    sidebar.currentSidebar = null;
  });

  it("renders the desktop popup with the pin and content", () => {
    const wrapper = mountPopup();

    expect(wrapper.find('[data-testid="context-menu-desktop"]').exists()).toBe(
      true,
    );
    expect(wrapper.find('[data-testid="responsive-panel"]').exists()).toBe(
      false,
    );
    expect(wrapper.find('[data-testid="context-menu-pin"]').exists()).toBe(
      true,
    );
    expect(wrapper.getComponent({ name: "UAlert" }).props("title")).toBe(
      "map.contextMenuPopup.title",
    );
    expect(wrapper.getComponent({ name: "UAlert" }).props("close")).toEqual({
      color: "primary",
      variant: "ghost",
      size: "xs",
      square: true,
    });
    expect(
      wrapper.getComponent({ name: "ContextMenuPopupContent" }).props(),
    ).toMatchObject({
      coordinate: [2600000, 1200000],
      enabled: true,
    });
  });

  it("passes the disabled state to the content", () => {
    state.enabled = false;
    const wrapper = mountPopup();

    expect(
      wrapper
        .getComponent({ name: "ContextMenuPopupContent" })
        .props("enabled"),
    ).toBe(false);
  });

  it("delegates close events from the desktop popup", () => {
    const wrapper = mountPopup();

    wrapper.getComponent({ name: "UAlert" }).vm.$emit("update:open");

    expect(closeMock).toHaveBeenCalledOnce();
  });

  it("closes the coming soon popup on desktop", () => {
    state.enabled = false;
    const wrapper = mountPopup();
    const alert = wrapper.getComponent({ name: "UAlert" });

    expect(alert.props("close")).toBeTruthy();
    alert.vm.$emit("update:open");

    expect(closeMock).toHaveBeenCalledOnce();
  });

  it("renders the pin and a bottom drawer on mobile", () => {
    isDesktop.value = false;
    const wrapper = mountPopup();
    const panel = wrapper.getComponent({ name: "ResponsivePanel" });

    expect(wrapper.find('[data-testid="context-menu-desktop"]').exists()).toBe(
      false,
    );
    expect(wrapper.find('[data-testid="context-menu-pin"]').exists()).toBe(
      true,
    );
    expect(wrapper.find('[data-testid="context-menu-drawer"]').exists()).toBe(
      true,
    );
    expect(panel.props()).toMatchObject({
      title: "map.contextMenuPopup.title",
      closeLabel: "map.contextMenuPopup.close",
      expandLabel: "map.contextMenuPopup.expand",
      collapseLabel: "map.contextMenuPopup.collapse",
      isVisible: true,
      hasCloseButton: true,
    });
    expect(
      wrapper.getComponent({ name: "ContextMenuPopupContent" }).props(),
    ).toMatchObject({
      coordinate: [2600000, 1200000],
      enabled: true,
    });
  });

  it("closes the mobile drawer through the panel", () => {
    isDesktop.value = false;
    const wrapper = mountPopup();

    wrapper.getComponent({ name: "ResponsivePanel" }).vm.$emit("close");

    expect(closeMock).toHaveBeenCalledOnce();
  });

  it("does not mount the drawer while hidden", () => {
    isDesktop.value = false;
    const wrapper = mountPopup(false);

    expect(wrapper.find('[data-testid="responsive-panel"]').exists()).toBe(
      false,
    );
    expect(
      wrapper.get('[data-testid="context-menu-popup"]').attributes("style"),
    ).toContain("display: none");
  });

  it("closes an open map panel and the feature info when the mobile drawer opens", () => {
    isDesktop.value = false;

    mountPopup();

    expect(sidebar.closeSidebar).toHaveBeenCalledOnce();
    expect(resetFeaturesMock).toHaveBeenCalledOnce();
  });

  it("closes the mobile drawer when a map panel opens", async () => {
    isDesktop.value = false;
    mountPopup();

    sidebar.currentSidebar = "layerCart";
    await nextTick();

    expect(closeMock).toHaveBeenCalledOnce();
  });

  it("does not close map panels on desktop", async () => {
    mountPopup();

    sidebar.currentSidebar = "layerCart";
    await nextTick();

    expect(sidebar.closeSidebar).not.toHaveBeenCalled();
    expect(closeMock).not.toHaveBeenCalled();
  });
});
