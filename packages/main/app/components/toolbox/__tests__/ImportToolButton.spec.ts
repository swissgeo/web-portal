import { mockNuxtImport } from "@nuxt/test-utils/runtime";
import { mount } from "@vue/test-utils";
import { useToolboxStore } from "~/stores/toolbox";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";

import ImportToolButton from "@/components/toolbox/toolboxButtons/ImportToolButton.vue";

const { importSources } = await vi.hoisted(async () => {
  const { ref } = await import("vue");
  return { importSources: ref<string[]>(["file"]) };
});

vi.mock("vue-i18n", () => ({
  useI18n: () => ({ t: (key: string) => key }),
}));
mockNuxtImport("useImportSources", () => () => importSources);

describe("ImportToolButton.vue", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    importSources.value = ["file"];
  });

  function mountButton() {
    return mount(ImportToolButton, {
      shallow: true,
      global: {
        stubs: {
          ToolBoxButton: {
            template:
              '<button :disabled="isDisabled" :data-active="isActive" @click="$emit(\'click\')">{{ title }}</button>',
            props: ["title", "isActive", "isDisabled", "iconName"],
            emits: ["click"],
          },
          FeatureFlagWrapper: {
            props: ["featureFlagEnabled"],
            template: '<div><slot :is-disabled="!featureFlagEnabled" /></div>',
          },
        },
      },
    });
  }

  it("opens and closes the import panel", async () => {
    const toolboxStore = useToolboxStore();
    const button = mountButton().get("button");
    expect(button.text()).toBe("toolbox.import.buttonTitle");

    await button.trigger("click");
    expect(toolboxStore.activeDetailPanel).toBe("import");
    expect(button.attributes("data-active")).toBe("true");

    await button.trigger("click");
    expect(toolboxStore.activeDetailPanel).toBeNull();
  });

  it("is disabled without any import source", () => {
    importSources.value = [];

    expect(mountButton().get("button").attributes("disabled")).toBeDefined();
  });
});
