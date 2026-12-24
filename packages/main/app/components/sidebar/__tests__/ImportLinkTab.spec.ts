import { mockNuxtImport } from "@nuxt/test-utils/runtime";
import { shallowMount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";

import ImportLinkTab from "@/components/sidebar/import/ImportLinkTab.vue";

const importFileUrl = vi.fn();
vi.mock("@/composables/useFileImport", () => ({
  useFileImport: () => ({ importFileUrl }),
}));

vi.mock("vue-i18n", () => ({
  useI18n: () => ({
    t: (key: string, params?: Record<string, unknown>) =>
      params ? `${key} ${JSON.stringify(params)}` : key,
  }),
}));

const toastAdd = vi.fn();
mockNuxtImport("useToaster", () => () => ({ add: toastAdd }));

const URL = "https://example.com/data.kml";

function mountTab() {
  return shallowMount(ImportLinkTab, {
    global: {
      stubs: {
        UFormField: {
          name: "UFormField",
          props: ["label", "description"],
          template: "<div><slot /></div>",
        },
        UInput: {
          props: ["modelValue"],
          emits: ["update:modelValue"],
          template:
            '<input :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" />',
        },
      },
    },
  });
}

async function enterLink(wrapper: ReturnType<typeof mountTab>, url = URL) {
  await wrapper.get('[data-testid="file-url-input"]').setValue(url);
}

describe("ImportLinkTab.vue", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("lists the formats of a link under its label", () => {
    const field = mountTab().getComponent({ name: "UFormField" });

    expect(field.props("label")).toBe("toolbox.import.fileUrlLabel");
    expect(field.props("description")).toBe(
      'toolbox.import.fileUrlFormats {"formats":"GPX, KML, KMZ, GeoJSON, COG"}',
    );
  });

  it("can import once a link is entered", async () => {
    const wrapper = mountTab();
    expect(wrapper.vm.canImport).toBe(false);

    await enterLink(wrapper, "   ");
    expect(wrapper.vm.canImport).toBe(false);

    await enterLink(wrapper);
    expect(wrapper.vm.canImport).toBe(true);
  });

  it("imports the link, tells it and clears the field", async () => {
    const wrapper = mountTab();
    await enterLink(wrapper, ` ${URL} `);

    await wrapper.vm.submit();

    expect(importFileUrl).toHaveBeenCalledExactlyOnceWith(URL);
    expect(toastAdd).toHaveBeenCalledWith({
      color: "success",
      title: 'toolbox.import.successMessage {"fileName":"data.kml"}',
    });
    expect(
      (
        wrapper.get('[data-testid="file-url-input"]')
          .element as HTMLInputElement
      ).value,
    ).toBe("");
  });

  it("tells why the import failed and keeps the link", async () => {
    importFileUrl.mockRejectedValueOnce(new Error("Fetch failed"));
    const wrapper = mountTab();
    await enterLink(wrapper);

    await wrapper.vm.submit();

    expect(toastAdd).toHaveBeenCalledWith({
      color: "error",
      title: "Fetch failed",
    });
    expect(wrapper.vm.canImport).toBe(true);
  });

  it("asks for a link when none is entered", async () => {
    await mountTab().vm.submit();

    expect(importFileUrl).not.toHaveBeenCalled();
    expect(toastAdd).toHaveBeenCalledWith({
      color: "error",
      title: "toolbox.import.errorMessages.noUrlEntered",
    });
  });
});
