import { mockNuxtImport } from "@nuxt/test-utils/runtime";
import { shallowMount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";

import ImportFileTab from "@/components/sidebar/import/ImportFileTab.vue";

const importFile = vi.fn();
vi.mock("@/composables/useFileImport", () => ({
  useFileImport: () => ({ importFile }),
}));

vi.mock("vue-i18n", () => ({
  useI18n: () => ({ t: (key: string) => key }),
}));

const toastAdd = vi.fn();
mockNuxtImport("useToaster", () => () => ({ add: toastAdd }));

const stubs = {
  UFormField: {
    props: ["label", "help"],
    template: "<div>{{ label }} {{ help }}<slot /></div>",
  },
  UFileUpload: {
    name: "UFileUpload",
    props: ["modelValue", "accept"],
    emits: ["update:modelValue"],
    template:
      '<div><slot name="leading" /><slot name="label" /><slot name="description" /></div>',
  },
};

function mountTab() {
  return shallowMount(ImportFileTab, { global: { stubs } });
}

async function selectFile(
  wrapper: ReturnType<typeof mountTab>,
  file = new File(["test"], "test.kml"),
) {
  wrapper
    .getComponent({ name: "UFileUpload" })
    .vm.$emit("update:modelValue", file);
  await nextTick();
  return file;
}

describe("ImportFileTab.vue", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("accepts and lists the supported formats", () => {
    const upload = mountTab().getComponent({ name: "UFileUpload" });

    expect(upload.props("accept")).toBe(
      ".gpx,.kml,.kmz,.geojson,.json,.tif,.tiff",
    );
    expect(upload.text()).toContain(
      ".gpx, .kml, .kmz, .geojson, .json, .tif, .tiff",
    );
  });

  it("can import once a file is selected", async () => {
    const wrapper = mountTab();
    expect(wrapper.vm.canImport).toBe(false);

    await selectFile(wrapper);

    expect(wrapper.vm.canImport).toBe(true);
  });

  it("imports the selected file, tells it and clears the selection", async () => {
    const wrapper = mountTab();
    const file = await selectFile(wrapper);

    await wrapper.vm.submit();

    expect(importFile).toHaveBeenCalledExactlyOnceWith(file);
    expect(toastAdd).toHaveBeenCalledWith({
      color: "success",
      title: "toolbox.import.successMessage",
    });
    expect(wrapper.vm.canImport).toBe(false);
  });

  it("tells why the import failed and keeps the file", async () => {
    importFile.mockRejectedValueOnce(new Error("Import failed"));
    const wrapper = mountTab();
    await selectFile(wrapper);

    await wrapper.vm.submit();

    expect(toastAdd).toHaveBeenCalledWith({
      color: "error",
      title: "Import failed",
    });
    expect(wrapper.vm.canImport).toBe(true);
  });

  it("asks for a file when none is selected", async () => {
    await mountTab().vm.submit();

    expect(importFile).not.toHaveBeenCalled();
    expect(toastAdd).toHaveBeenCalledWith({
      color: "error",
      title: "toolbox.import.errorMessages.noFileSelected",
    });
  });

  describe("file size warning", () => {
    async function selectFileOfSize(megabytes: number) {
      const wrapper = mountTab();
      const file = new File(["test"], "test.kml");
      Object.defineProperty(file, "size", { value: megabytes * 1024 * 1024 });
      await selectFile(wrapper, file);
      return { wrapper, file };
    }

    it("warns about a file above 500 MB but still imports it", async () => {
      const { wrapper, file } = await selectFileOfSize(501);

      expect(toastAdd).toHaveBeenCalledExactlyOnceWith({
        color: "warning",
        title: "toolbox.import.errorMessages.fileSizeWarning",
      });

      await wrapper.vm.submit();
      expect(importFile).toHaveBeenCalledExactlyOnceWith(file);
    });

    it("does not warn about a file of 500 MB", async () => {
      await selectFileOfSize(500);

      expect(toastAdd).not.toHaveBeenCalled();
    });
  });

  it("picks the file from a button in the drawer and names the chosen file", async () => {
    const open = vi.fn();
    const removeFile = vi.fn();
    const wrapper = shallowMount(ImportFileTab, {
      props: { inDrawer: true },
      global: {
        stubs: {
          ...stubs,
          UButton: {
            emits: ["click"],
            template: "<button @click=\"$emit('click')\"><slot /></button>",
          },
          UFileUpload: {
            name: "UFileUpload",
            emits: ["update:modelValue"],
            setup: () => ({ open, removeFile }),
            template:
              '<div><slot :open="open" :remove-file="removeFile" /></div>',
          },
        },
      },
    });

    expect(wrapper.text()).toContain(
      "toolbox.import.acceptedFormats: .gpx, .kml, .kmz, .geojson, .json, .tif, .tiff",
    );
    await wrapper
      .get('[data-testid="import-file-choose-button"]')
      .trigger("click");
    expect(open).toHaveBeenCalled();
    expect(wrapper.find('[data-testid="import-selected-file"]').exists()).toBe(
      false,
    );

    await selectFile(wrapper, new File(["x"], "a.kml"));

    const selected = wrapper.get('[data-testid="import-selected-file"]');
    expect(selected.text()).toBe("a.kml");
    await selected.get("button").trigger("click");
    expect(removeFile).toHaveBeenCalled();
  });
});
