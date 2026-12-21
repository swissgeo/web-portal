import { mockNuxtImport } from "@nuxt/test-utils/runtime";
import { SidebarType, useSidebarStore } from "@swissgeo/skeleton";
import { mount } from "@vue/test-utils";
import { useToolboxStore } from "~/stores/toolbox";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";

import ToolboxDetail from "@/components/toolbox/ToolboxDetail.vue";

const { isDesktop } = await vi.hoisted(async () => {
  const { ref } = await import("vue");
  return { isDesktop: ref(true) };
});

mockNuxtImport("useIsDesktop", () => () => isDesktop);
mockNuxtImport("useI18n", () => () => ({ t: (key: string) => key }));

describe("ToolboxDetail.vue", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    isDesktop.value = true;
  });

  function mountDetail() {
    return mount(ToolboxDetail, {
      shallow: true,
      global: {
        stubs: {
          ResponsivePanel: {
            name: "ResponsivePanel",
            props: ["title", "hasHeader", "hasOwnScroller"],
            emits: ["close"],
            template: "<div><slot /></div>",
          },
        },
      },
    });
  }

  it("renders nothing when no panel is active", () => {
    const wrapper = mountDetail();
    expect(wrapper.find("div").exists()).toBe(false);
  });

  it("renders the outer container when a panel is active", () => {
    const toolboxStore = useToolboxStore();
    toolboxStore.toggleDetailPanel("share");

    const wrapper = mountDetail();
    expect(wrapper.find("div").exists()).toBe(true);
  });

  it("hides all panels when panel is closed", async () => {
    const toolboxStore = useToolboxStore();
    toolboxStore.toggleDetailPanel("share");
    toolboxStore.toggleDetailPanel("share");

    const wrapper = mountDetail();
    await wrapper.vm.$nextTick();
    expect(wrapper.findComponent({ name: "ToolboxShare" }).exists()).toBe(
      false,
    );
  });

  describe("on a mobile viewport", () => {
    beforeEach(() => {
      isDesktop.value = false;
    });

    it("shows the tool in the drawer above the footer", () => {
      useToolboxStore().activeDetailPanel = "share";

      const panel = mountDetail().findComponent({ name: "ResponsivePanel" });

      expect(panel.exists()).toBe(true);
      expect(panel.props("title")).toBe("toolbox.share.title");
      expect(panel.props("hasHeader")).toBe(false);
    });

    it("closes the tool when the drawer closes", async () => {
      const toolboxStore = useToolboxStore();
      toolboxStore.activeDetailPanel = "share";

      await mountDetail()
        .findComponent({ name: "ResponsivePanel" })
        .vm.$emit("close");

      expect(toolboxStore.activeDetailPanel).toBeNull();
    });

    it("lets the drawing panel scroll itself", () => {
      useToolboxStore().activeDetailPanel = "drawing";

      const panel = mountDetail().findComponent({ name: "ResponsivePanel" });

      expect(panel.props("hasOwnScroller")).toBe(true);
    });

    it("shows the import in the drawer, with a way back to the tools", async () => {
      const toolboxStore = useToolboxStore();
      toolboxStore.activeDetailPanel = "import";

      const wrapper = mountDetail();
      // The import brings its own drawer, with its buttons pinned at the bottom
      expect(wrapper.findComponent({ name: "ResponsivePanel" }).exists()).toBe(
        false,
      );
      const importPanel = wrapper.findComponent({ name: "ImportPanel" });
      expect(importPanel.props("inDrawer")).toBe(true);

      importPanel.vm.$emit("back");
      await nextTick();

      expect(toolboxStore.activeDetailPanel).toBeNull();
      expect(useSidebarStore().currentSidebar).toBe(SidebarType.TOOLS);
    });

    it("closes the import from its cancel button", () => {
      const toolboxStore = useToolboxStore();
      toolboxStore.activeDetailPanel = "import";

      mountDetail().findComponent({ name: "ImportPanel" }).vm.$emit("close");

      expect(toolboxStore.activeDetailPanel).toBeNull();
    });

    it("closes the import when the window becomes a desktop", async () => {
      const toolboxStore = useToolboxStore();
      toolboxStore.activeDetailPanel = "import";
      const wrapper = mountDetail();

      isDesktop.value = true;
      await nextTick();

      expect(toolboxStore.activeDetailPanel).toBeNull();
      expect(wrapper.findComponent({ name: "ImportPanel" }).exists()).toBe(
        false,
      );
    });
  });
});
