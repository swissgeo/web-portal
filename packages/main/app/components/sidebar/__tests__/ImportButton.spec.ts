import { mockNuxtImport } from "@nuxt/test-utils/runtime";
import { mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";

import ImportButton from "@/components/sidebar/import/ImportButton.vue";

const { enabledFlags } = vi.hoisted(() => ({
  enabledFlags: new Set<string>(),
}));

vi.mock("vue-i18n", () => ({
  useI18n: () => ({ t: (key: string) => key }),
}));

mockNuxtImport("useFeatureFlags", () => () => ({
  isEnabled: (flag: string) => enabledFlags.has(flag),
}));

function mountButton(open = false) {
  return mount(ImportButton, {
    props: { open },
    global: {
      stubs: {
        FeatureFlagWrapper: {
          props: ["featureFlagEnabled"],
          template: '<div><slot :is-disabled="!featureFlagEnabled" /></div>',
        },
        UButton: { props: ["label"], template: "<button>{{ label }}</button>" },
      },
    },
  });
}

describe("ImportButton.vue", () => {
  beforeEach(() => {
    enabledFlags.clear();
    enabledFlags.add("tools.enableImportFile");
  });

  it("shows its label", () => {
    expect(mountButton().get("button").text()).toBe(
      "toolbox.import.buttonTitle",
    );
  });

  it.each([false, true])("toggles the panel when open is %s", async (open) => {
    const wrapper = mountButton(open);
    const button = wrapper.get("button");
    expect(button.attributes("aria-expanded")).toBe(String(open));

    await button.trigger("click");

    expect(wrapper.emitted("update:open")).toEqual([[!open]]);
  });

  it.each([
    "tools.enableImportFile",
    "tools.enableImportLink",
    "tools.enableImportDrawing",
  ])("is available with only %s", (flag) => {
    enabledFlags.clear();
    enabledFlags.add(flag);

    expect(mountButton().get("button").attributes("disabled")).toBeUndefined();
  });

  it("is disabled while the import is not available", () => {
    enabledFlags.clear();

    expect(mountButton().get("button").attributes("disabled")).toBeDefined();
  });
});
