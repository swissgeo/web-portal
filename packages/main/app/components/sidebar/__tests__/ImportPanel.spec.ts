import { mockNuxtImport } from "@nuxt/test-utils/runtime";
import { shallowMount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick, ref } from "vue";

import ImportPanel from "@/components/sidebar/import/ImportPanel.vue";

vi.mock("vue-i18n", () => ({
  useI18n: () => ({ t: (key: string) => key }),
}));

const { disabledFlags } = vi.hoisted(() => ({
  disabledFlags: new Set<string>(),
}));
mockNuxtImport("useFeatureFlags", () => () => ({
  isEnabled: (flag: string) => !disabledFlags.has(flag),
}));

type Source = "file" | "link" | "drawing";

// Each tab tells the panel whether it can import and imports on submit
const tabState = {} as Record<
  Source,
  {
    canImport: ReturnType<typeof ref<boolean>>;
    isImporting: ReturnType<typeof ref<boolean>>;
    submit: ReturnType<typeof vi.fn>;
  }
>;
function tabStub(source: Source, name: string) {
  return {
    name,
    props: ["inDrawer"],
    setup(_props: unknown, { expose }: { expose: (_api: object) => void }) {
      expose(tabState[source]);
      return {};
    },
    template: `<div data-tab="${source}" />`,
  };
}

const globalStubs = {
  // The content is shared by the card and the drawer through a reusable template
  DefineContent: false,
  Content: false,
  DefineActions: false,
  Actions: false,
  ResponsivePanel: {
    name: "ResponsivePanel",
    props: ["title", "hasHeader"],
    emits: ["close"],
    template:
      '<div data-stub="ResponsivePanel"><slot /><footer><slot name="footer" /></footer></div>',
  },
  UAlert: {
    name: "UAlert",
    emits: ["update:open"],
    template: '<div><slot name="description" /></div>',
  },
  UButton: {
    props: ["disabled", "loading"],
    emits: ["click"],
    template:
      '<button :disabled="disabled" :data-loading="loading" @click="$emit(\'click\')"><slot /></button>',
  },
  UTabs: {
    name: "UTabs",
    props: ["items", "modelValue"],
    template:
      '<div><template v-for="item in items" :key="item.value"><slot :name="item.slot" /></template></div>',
  },
  ImportFileTab: tabStub("file", "ImportFileTab"),
  ImportLinkTab: tabStub("link", "ImportLinkTab"),
  ImportDrawingTab: tabStub("drawing", "ImportDrawingTab"),
};

function mountPanel(inDrawer = false) {
  return shallowMount(ImportPanel, {
    props: { inDrawer },
    global: { stubs: globalStubs },
  });
}

describe("ImportPanel.vue", () => {
  beforeEach(() => {
    disabledFlags.clear();
    for (const source of ["file", "link", "drawing"] as const) {
      tabState[source] = {
        canImport: ref(false),
        isImporting: ref(false),
        submit: vi.fn(),
      };
    }
  });

  describe("enabled sources", () => {
    function tabsOf(wrapper: ReturnType<typeof mountPanel>) {
      const tabs = wrapper.getComponent({ name: "UTabs" });
      const items = tabs.props("items") as {
        value: string;
        disabled?: boolean;
        isUnavailable: boolean;
      }[];
      return {
        tabs,
        active: tabs.props("modelValue"),
        sources: items.map(({ value }) => value),
        unavailable: items
          .filter(({ isUnavailable }) => isUnavailable)
          .map(({ value }) => value),
        // A disabled tab would swallow the tap that shows why it is unavailable
        disabled: items.filter(({ disabled }) => disabled),
      };
    }

    it("offers all sources, none disabled when all are enabled", () => {
      const wrapper = mountPanel();
      const { active, sources, unavailable } = tabsOf(wrapper);

      expect(sources).toEqual(["file", "link", "drawing"]);
      expect(unavailable).toEqual([]);
      expect(active).toBe("file");
      expect(wrapper.text()).toContain("toolbox.import.description");
    });

    it("still lists the sources that are not enabled, but unavailable", () => {
      disabledFlags.add("tools.enableImportLink");
      disabledFlags.add("tools.enableImportDrawing");
      const { sources, unavailable, disabled } = tabsOf(mountPanel());

      expect(sources).toEqual(["file", "link", "drawing"]);
      expect(unavailable).toEqual(["link", "drawing"]);
      expect(disabled).toEqual([]);
    });

    it("does not switch to an unavailable source", async () => {
      disabledFlags.add("tools.enableImportLink");
      const { tabs } = tabsOf(mountPanel());

      await tabs.vm.$emit("update:modelValue", "link");
      expect(tabs.props("modelValue")).toBe("file");

      await tabs.vm.$emit("update:modelValue", "drawing");
      expect(tabs.props("modelValue")).toBe("drawing");
    });

    it("starts on the first enabled source", () => {
      disabledFlags.add("tools.enableImportFile");

      expect(tabsOf(mountPanel()).active).toBe("link");
    });

    it("keeps every tab mounted, so each keeps its input", () => {
      const wrapper = mountPanel(true);

      expect(
        wrapper.findAll("[data-tab]").map((tab) => tab.attributes("data-tab")),
      ).toEqual(["file", "link", "drawing"]);
      expect(
        wrapper.getComponent({ name: "ImportFileTab" }).props("inDrawer"),
      ).toBe(true);
    });
  });

  describe("submit button", () => {
    const submit = (wrapper: ReturnType<typeof mountPanel>) =>
      wrapper.get('[data-testid="import-submit-button"]');

    it("imports from the active tab once it can", async () => {
      const wrapper = mountPanel();
      expect(submit(wrapper).attributes("disabled")).toBeDefined();

      tabState.file.canImport.value = true;
      await nextTick();
      await submit(wrapper).trigger("click");

      expect(tabState.file.submit).toHaveBeenCalledOnce();
    });

    it("follows the tab that is shown", async () => {
      const wrapper = mountPanel();
      tabState.file.canImport.value = true;
      await wrapper
        .getComponent({ name: "UTabs" })
        .vm.$emit("update:modelValue", "link");
      expect(submit(wrapper).attributes("disabled")).toBeDefined();

      tabState.link.canImport.value = true;
      await nextTick();
      await submit(wrapper).trigger("click");

      expect(tabState.link.submit).toHaveBeenCalledOnce();
      expect(tabState.file.submit).not.toHaveBeenCalled();
    });

    it("waits while any tab imports", async () => {
      const wrapper = mountPanel();
      tabState.file.canImport.value = true;
      tabState.drawing.isImporting.value = true;
      await nextTick();

      expect(submit(wrapper).attributes("disabled")).toBeDefined();
      expect(submit(wrapper).attributes("data-loading")).toBe("true");
    });
  });

  it("asks to close from the cancel button and the close button", async () => {
    const wrapper = mountPanel();

    await wrapper.get('[data-testid="import-cancel-button"]').trigger("click");
    wrapper.getComponent({ name: "UAlert" }).vm.$emit("update:open", false);

    expect(wrapper.emitted("close")).toHaveLength(2);
  });

  describe("in the mobile drawer", () => {
    it("opens in a drawer of its own, with the buttons in its footer", () => {
      const wrapper = mountPanel(true);

      expect(wrapper.findComponent({ name: "UAlert" }).exists()).toBe(false);
      const drawer = wrapper.getComponent({ name: "ResponsivePanel" });
      expect(drawer.props("hasHeader")).toBe(false);
      for (const id of ["import-cancel-button", "import-submit-button"]) {
        expect(drawer.find(`footer [data-testid="${id}"]`).exists()).toBe(true);
      }
      expect(wrapper.get('[data-testid="import-panel"]').text()).toContain(
        "toolbox.import.title",
      );
    });

    it("goes back to the tools, closes from cancel and from the drawer", async () => {
      const wrapper = mountPanel(true);

      await wrapper.get('[data-testid="import-back-button"]').trigger("click");
      await wrapper
        .get('[data-testid="import-cancel-button"]')
        .trigger("click");
      wrapper.getComponent({ name: "ResponsivePanel" }).vm.$emit("close");

      expect(wrapper.emitted("back")).toHaveLength(1);
      expect(wrapper.emitted("close")).toHaveLength(2);
    });
  });
});
