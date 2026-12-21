import { mockNuxtImport } from "@nuxt/test-utils/runtime";
import { SidebarType, useSidebarStore } from "@swissgeo/skeleton";
import { mount } from "@vue/test-utils";
import Footer from "~/components/footer/Footer.vue";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";

const { isDesktop, navigateTo, route } = await vi.hoisted(async () => {
  const { reactive, ref } = await import("vue");
  return {
    isDesktop: ref(true),
    navigateTo: vi.fn(),
    route: reactive({
      meta: { datasetDetail: false },
      params: {} as Record<string, string>,
    }),
  };
});

mockNuxtImport("useIsDesktop", () => () => isDesktop);
mockNuxtImport("useRoute", () => () => route);
mockNuxtImport("useI18n", () => () => ({ t: (key: string) => key }));
mockNuxtImport("useLocalePath", () => () => (path: string) => `/de${path}`);
mockNuxtImport("navigateTo", () => navigateTo);

vi.mock("@swissgeo/map", async () => {
  const { reactive } = await import("vue");
  return {
    OLMapScale: { name: "OLMapScale", template: "<div />" },
    useMapStore: () => reactive({ olMap: null }),
  };
});

const stubs = {
  ClientOnly: { template: "<div><slot /></div>" },
  FooterMapInfos: { name: "FooterMapInfos", template: "<div />" },
  FooterLinks: { name: "FooterLinks", template: "<div />" },
  UDrawer: {
    name: "UDrawer",
    props: ["portal"],
    template: "<div><slot /></div>",
  },
  UButton: {
    name: "UButton",
    props: ["label", "variant"],
    template: "<button>{{ label }}</button>",
  },
};

function mountFooter() {
  return mount(Footer, { global: { stubs } });
}

function navButton(wrapper: ReturnType<typeof mountFooter>, label: string) {
  return wrapper
    .findAllComponents({ name: "UButton" })
    .find((button) => button.props("label") === `footer.mobileNav.${label}`)!;
}

describe("Footer.vue", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    isDesktop.value = true;
    route.meta.datasetDetail = false;
    navigateTo.mockClear();
  });

  it("shows the map infos and links on desktop, without mobile navigation", () => {
    const wrapper = mountFooter();

    expect(wrapper.findComponent({ name: "FooterMapInfos" }).exists()).toBe(
      true,
    );
    expect(wrapper.findComponent({ name: "FooterLinks" }).exists()).toBe(true);
    expect(navButton(wrapper, "catalog")).toBeUndefined();
  });

  describe("on mobile", () => {
    beforeEach(() => {
      isDesktop.value = false;
    });

    it("shows the navigation to map, catalog and tools", () => {
      const wrapper = mountFooter();

      expect(
        wrapper
          .findAllComponents({ name: "UButton" })
          .map((button) => button.props("label")),
      ).toEqual(
        expect.arrayContaining([
          "footer.mobileNav.map",
          "footer.mobileNav.catalog",
          "footer.mobileNav.tools",
        ]),
      );
      expect(wrapper.findComponent({ name: "FooterMapInfos" }).exists()).toBe(
        false,
      );
    });

    it("highlights the map while no sidebar is shown", () => {
      const wrapper = mountFooter();

      expect(navButton(wrapper, "map").props("variant")).toBe("solid-inverted");
      expect(navButton(wrapper, "catalog").props("variant")).toBe(
        "ghost-inverted",
      );
    });

    it("highlights the map while the layer cart is shown", () => {
      useSidebarStore().setSidebar(SidebarType.LAYER_CART);

      const wrapper = mountFooter();

      expect(navButton(wrapper, "map").props("variant")).toBe("solid-inverted");
      expect(navButton(wrapper, "catalog").props("variant")).toBe(
        "ghost-inverted",
      );
      expect(navButton(wrapper, "tools").props("variant")).toBe(
        "ghost-inverted",
      );
    });

    it("opens the catalog and highlights it instead of the map", async () => {
      const sidebarStore = useSidebarStore();
      sidebarStore.setSidebar(SidebarType.LAYER_CART);
      const wrapper = mountFooter();

      await navButton(wrapper, "catalog").trigger("click");

      expect(sidebarStore.currentSidebar).toBe(SidebarType.GEOCATALOG_TREE);
      expect(navButton(wrapper, "catalog").props("variant")).toBe(
        "solid-inverted",
      );
      expect(navButton(wrapper, "map").props("variant")).toBe("ghost-inverted");
    });

    // The catalog renders while the highlight changes, which stalls a color
    // transition halfway, with dark text on the dark background.
    it("switches the highlight without a color transition", async () => {
      const wrapper = mountFooter();

      await navButton(wrapper, "catalog").trigger("click");

      expect(navButton(wrapper, "catalog").classes()).toContain(
        "transition-none",
      );
    });

    it("opens the map info drawer behind the navigation bar", () => {
      expect(
        mountFooter().findComponent({ name: "UDrawer" }).props("portal"),
      ).toBe("#main");
    });

    it("goes to the map to show the catalog", async () => {
      await navButton(mountFooter(), "catalog").trigger("click");

      expect(navigateTo).toHaveBeenCalledWith("/de/map");
    });

    it("opens the layer cart on the map", async () => {
      const sidebarStore = useSidebarStore();

      await navButton(mountFooter(), "map").trigger("click");

      expect(sidebarStore.currentSidebar).toBe(SidebarType.LAYER_CART);
      expect(navigateTo).toHaveBeenCalledWith("/de/map");
    });

    it("closes the layer cart when it is already shown", async () => {
      const sidebarStore = useSidebarStore();
      sidebarStore.setSidebar(SidebarType.LAYER_CART);

      await navButton(mountFooter(), "map").trigger("click");

      expect(sidebarStore.isSidebarOpen).toBe(false);
      expect(navigateTo).not.toHaveBeenCalled();
    });

    it("brings the layer cart back from a dataset page instead of closing it", async () => {
      const sidebarStore = useSidebarStore();
      sidebarStore.setSidebar(SidebarType.LAYER_CART);
      route.meta.datasetDetail = true;

      await navButton(mountFooter(), "map").trigger("click");

      expect(sidebarStore.currentSidebar).toBe(SidebarType.LAYER_CART);
      expect(navigateTo).toHaveBeenCalledWith("/de/map");
    });

    it("switches from the catalog to the layer cart", async () => {
      const sidebarStore = useSidebarStore();
      sidebarStore.setSidebar(SidebarType.GEOCATALOG_TREE);

      await navButton(mountFooter(), "map").trigger("click");

      expect(sidebarStore.currentSidebar).toBe(SidebarType.LAYER_CART);
    });

    it.each`
      sidebar                        | active       | inactive
      ${SidebarType.LAYER_CART}      | ${"map"}     | ${"catalog"}
      ${SidebarType.GEOCATALOG_TREE} | ${"catalog"} | ${"map"}
    `(
      "keeps $active highlighted on a dataset page opened from the $sidebar, where back goes",
      ({ sidebar, active, inactive }) => {
        useSidebarStore().setSidebar(sidebar);
        route.meta.datasetDetail = true;

        const wrapper = mountFooter();

        expect(navButton(wrapper, active).props("variant")).toBe(
          "solid-inverted",
        );
        expect(navButton(wrapper, inactive).props("variant")).toBe(
          "ghost-inverted",
        );
      },
    );

    it("opens the tools drawer on the map and highlights it", async () => {
      const sidebarStore = useSidebarStore();
      sidebarStore.setSidebar(SidebarType.LAYER_CART);
      const wrapper = mountFooter();

      await navButton(wrapper, "tools").trigger("click");

      expect(sidebarStore.currentSidebar).toBe(SidebarType.TOOLS);
      expect(navigateTo).toHaveBeenCalledWith("/de/map");
      expect(navButton(wrapper, "tools").props("variant")).toBe(
        "solid-inverted",
      );
      expect(navButton(wrapper, "map").props("variant")).toBe("ghost-inverted");
    });

    it("closes the tools drawer when it is already shown", async () => {
      const sidebarStore = useSidebarStore();
      sidebarStore.setSidebar(SidebarType.TOOLS);

      await navButton(mountFooter(), "tools").trigger("click");

      expect(sidebarStore.isSidebarOpen).toBe(false);
      expect(navigateTo).not.toHaveBeenCalled();
    });

    it("shows the map panel handle only while no panel is shown", async () => {
      const sidebarStore = useSidebarStore();
      const wrapper = mountFooter();
      const handle = () => wrapper.find('[data-testid="map-panel-handle"]');

      expect(handle().exists()).toBe(true);

      sidebarStore.setSidebar(SidebarType.LAYER_CART);
      await nextTick();
      expect(handle().exists()).toBe(false);

      sidebarStore.closeSidebar();
      route.meta.datasetDetail = true;
      await nextTick();
      expect(handle().exists()).toBe(false);
    });

    it("opens the layer cart on the map by a swipe up on the map panel handle", async () => {
      const handle = mountFooter().find('[data-testid="map-panel-handle"]');
      const touch = (y: number) => ({
        touches: [{ clientX: 100, clientY: y }],
      });

      // the swipe listener is added once the handle is rendered
      await nextTick();

      await handle.trigger("touchstart", touch(300));
      await handle.trigger("touchmove", touch(200));
      await handle.trigger("touchend", touch(200));

      expect(useSidebarStore().currentSidebar).toBe(SidebarType.LAYER_CART);
      expect(navigateTo).toHaveBeenCalledWith("/de/map");
    });

    it("highlights neither map nor catalog when another sidebar is shown", () => {
      useSidebarStore().setSidebar(SidebarType.CONTENT);

      const wrapper = mountFooter();

      expect(navButton(wrapper, "map").props("variant")).toBe("ghost-inverted");
      expect(navButton(wrapper, "catalog").props("variant")).toBe(
        "ghost-inverted",
      );
    });
  });
});
