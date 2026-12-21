import type { ComponentPublicInstance } from "vue";

import { mockNuxtImport } from "@nuxt/test-utils/runtime";
import { shallowMount } from "@vue/test-utils";
import { beforeEach, describe, it, expect, vi } from "vitest";
import { nextTick } from "vue";

import type { SwissgeoUrlValidationResult } from "@/composables/useImportDrawing";

import ImportPanel from "@/components/sidebar/import/ImportPanel.vue";

type ImportPanelVm = ComponentPublicInstance & {
  onImportDrawing: (_asAdmin?: boolean) => Promise<void>;
  handleImport: () => Promise<void>;
  handleFileUrlImport: () => Promise<void>;
  selectedFile: File | undefined;
  fileUrl: string;
  activeTab: "file" | "link" | "drawing";
};

const importFileSpy = vi.fn();
const importFileUrlSpy = vi.fn();
vi.mock("@/composables/useFileImport", () => ({
  useFileImport: vi.fn(() => ({
    importFile: importFileSpy,
    importFileUrl: importFileUrlSpy,
  })),
}));

const { drawingImport, isConfirmModalOpen, noteVariant, resolveConfirmMock } =
  await vi.hoisted(async () => {
    const { ref } = await import("vue");
    const isConfirmModalOpen = ref(false);
    const noteVariant = ref<"temporary" | "adminSync" | "legacyCopy">(
      "temporary",
    );
    const resolveConfirmMock = vi.fn();
    return {
      isConfirmModalOpen,
      noteVariant,
      resolveConfirmMock,
      drawingImport: {
        url: ref(""),
        isLoading: ref(false),
        errorMessage: ref(""),
        successMessage: ref(""),
        importLegacyDrawing: vi.fn(),
        importSwissgeoDrawing: vi.fn(),
        isCheckingUrl: ref(false),
        isUrlOnValidLegacyDomain: ref(false),
        swissGeoUrlValidation: ref<SwissgeoUrlValidationResult>({
          isValid: false,
          drawingId: "",
          adminId: "",
          adminIdProvided: false,
        }),
        isConfirmModalOpen,
        noteVariant,
        resolveConfirm: resolveConfirmMock,
      },
    };
  });
vi.mock("@/composables/useImportDrawing", () => ({
  useImportDrawing: () => drawingImport,
}));

vi.mock("vue-i18n", () => ({
  useI18n: () => ({ t: (key: string) => key }),
}));

const { disabledFlags } = vi.hoisted(() => ({
  disabledFlags: new Set<string>(),
}));
mockNuxtImport("useFeatureFlags", () => () => ({
  isEnabled: (flag: string) => !disabledFlags.has(flag),
}));

const toastAdd = vi.fn();
mockNuxtImport("useToaster", () => () => ({ add: toastAdd }));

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
  ConfirmDialog: {
    name: "ConfirmDialog",
    props: [
      "open",
      "title",
      "description",
      "note",
      "confirmLabel",
      "cancelLabel",
    ],
    emits: ["confirm", "cancel", "update:open"],
    template:
      '<div data-testid="confirm-dialog-stub" :title="title" :data-note="note" />',
  },
  UAlert: {
    name: "UAlert",
    emits: ["update:open"],
    template: '<div><slot name="description" /></div>',
  },
  UButton: { template: "<button><slot /></button>" },
  UFileUpload: { template: "<div><slot /></div>" },
  UInput: { template: "<input />" },
  UTabs: {
    name: "UTabs",
    props: ["items", "modelValue"],
    template: "<div />",
  },
};

describe("ImportPanel.vue", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    disabledFlags.clear();
    drawingImport.url.value = "";
    drawingImport.isCheckingUrl.value = false;
    drawingImport.isUrlOnValidLegacyDomain.value = false;
    drawingImport.swissGeoUrlValidation.value = {
      isValid: false,
      drawingId: "",
      adminId: "",
      adminIdProvided: false,
    };
    isConfirmModalOpen.value = false;
    noteVariant.value = "temporary";
  });

  it("renders correctly", () => {
    const wrapper = shallowMount(ImportPanel, {
      global: { stubs: globalStubs },
    });
    expect(wrapper.exists()).toBe(true);
  });

  it("shows error toast when no file is selected", async () => {
    const wrapper = shallowMount(ImportPanel, {
      global: { stubs: globalStubs },
    });

    await (wrapper.vm as ImportPanelVm).handleImport();

    expect(toastAdd).toHaveBeenCalledWith(
      expect.objectContaining({
        color: "error",
        title: "toolbox.import.errorMessages.noFileSelected",
      }),
    );
  });

  it("calls importFile when a file is selected and import is triggered", async () => {
    const wrapper = shallowMount(ImportPanel, {
      global: { stubs: globalStubs },
    });
    const file = new File(["test"], "test.kml", {
      type: "application/vnd.google-earth.kml+xml",
    });

    (wrapper.vm as ImportPanelVm).selectedFile = file;
    await wrapper.vm.$nextTick();

    await (wrapper.vm as ImportPanelVm).handleImport();

    expect(importFileSpy).toHaveBeenCalledWith(file);
  });

  it("shows error toast when no URL is entered for file URL import", async () => {
    const wrapper = shallowMount(ImportPanel, {
      global: { stubs: globalStubs },
    });

    (wrapper.vm as ImportPanelVm).fileUrl = "";
    await (wrapper.vm as ImportPanelVm).handleFileUrlImport();

    expect(toastAdd).toHaveBeenCalledWith(
      expect.objectContaining({
        color: "error",
        title: "toolbox.import.errorMessages.noUrlEntered",
      }),
    );
  });

  it("calls importFileUrl when a URL is entered and import is triggered", async () => {
    const wrapper = shallowMount(ImportPanel, {
      global: { stubs: globalStubs },
    });

    (wrapper.vm as ImportPanelVm).fileUrl = "https://example.com/data.kml";
    await wrapper.vm.$nextTick();

    await (wrapper.vm as ImportPanelVm).handleFileUrlImport();

    expect(importFileUrlSpy).toHaveBeenCalledWith(
      "https://example.com/data.kml",
    );
  });

  it("shows success toast after successful file import", async () => {
    importFileSpy.mockResolvedValueOnce(undefined);
    const wrapper = shallowMount(ImportPanel, {
      global: { stubs: globalStubs },
    });
    const file = new File(["test"], "test.kml");

    (wrapper.vm as ImportPanelVm).selectedFile = file;
    await wrapper.vm.$nextTick();

    await (wrapper.vm as ImportPanelVm).handleImport();

    expect(toastAdd).toHaveBeenCalledWith(
      expect.objectContaining({
        color: "success",
        title: "toolbox.import.successMessage",
      }),
    );
  });

  it("shows error toast when file import throws", async () => {
    importFileSpy.mockRejectedValueOnce(new Error("Import failed"));
    const wrapper = shallowMount(ImportPanel, {
      global: { stubs: globalStubs },
    });
    const file = new File(["test"], "test.kml");

    (wrapper.vm as ImportPanelVm).selectedFile = file;
    await wrapper.vm.$nextTick();

    await (wrapper.vm as ImportPanelVm).handleImport();

    expect(toastAdd).toHaveBeenCalledWith(
      expect.objectContaining({
        color: "error",
        title: "Import failed",
      }),
    );
  });

  it("shows success toast after successful URL import", async () => {
    importFileUrlSpy.mockResolvedValueOnce(undefined);
    const wrapper = shallowMount(ImportPanel, {
      global: { stubs: globalStubs },
    });

    (wrapper.vm as ImportPanelVm).fileUrl = "https://example.com/data.kml";
    await wrapper.vm.$nextTick();

    await (wrapper.vm as ImportPanelVm).handleFileUrlImport();

    expect(toastAdd).toHaveBeenCalledWith(
      expect.objectContaining({
        color: "success",
        title: "toolbox.import.successMessage",
      }),
    );
  });

  it("shows error toast when URL import throws", async () => {
    importFileUrlSpy.mockRejectedValueOnce(new Error("Fetch failed"));
    const wrapper = shallowMount(ImportPanel, {
      global: { stubs: globalStubs },
    });

    (wrapper.vm as ImportPanelVm).fileUrl = "https://example.com/data.kml";
    await wrapper.vm.$nextTick();

    await (wrapper.vm as ImportPanelVm).handleFileUrlImport();

    expect(toastAdd).toHaveBeenCalledWith(
      expect.objectContaining({
        color: "error",
        title: "Fetch failed",
      }),
    );
  });

  it("clears fileUrl after successful URL import", async () => {
    importFileUrlSpy.mockResolvedValueOnce(undefined);
    const wrapper = shallowMount(ImportPanel, {
      global: { stubs: globalStubs },
    });

    (wrapper.vm as ImportPanelVm).fileUrl = "https://example.com/data.kml";
    await wrapper.vm.$nextTick();

    await (wrapper.vm as ImportPanelVm).handleFileUrlImport();

    expect((wrapper.vm as ImportPanelVm).fileUrl).toBe("");
  });

  it("imports legacy drawings through the legacy importer", async () => {
    drawingImport.url.value = "https://map.geo.admin.ch/#/map";
    const wrapper = shallowMount(ImportPanel, {
      global: { stubs: globalStubs },
    });
    await (wrapper.vm as ImportPanelVm).onImportDrawing();
    expect(drawingImport.importLegacyDrawing).toHaveBeenCalledOnce();
    expect(drawingImport.importSwissgeoDrawing).not.toHaveBeenCalled();
  });

  it.each([false, true])(
    "imports validated Swissgeo drawings with admin mode %s",
    async (asAdmin) => {
      drawingImport.url.value = "https://drawings.test/drawing#admin";
      drawingImport.swissGeoUrlValidation.value = {
        isValid: true,
        drawingId: "drawing",
        adminId: "admin",
        adminIdProvided: true,
      };
      const wrapper = shallowMount(ImportPanel, {
        global: { stubs: globalStubs },
      });
      await (wrapper.vm as ImportPanelVm).onImportDrawing(asAdmin);
      expect(drawingImport.importSwissgeoDrawing).toHaveBeenCalledWith(asAdmin);
      expect(drawingImport.importLegacyDrawing).not.toHaveBeenCalled();
      expect(drawingImport.url.value).toBe("");
    },
  );

  it("falls back to a read-only import when admin auth is unavailable", async () => {
    drawingImport.swissGeoUrlValidation.value = {
      isValid: true,
      drawingId: "drawing",
      adminId: "",
      adminIdProvided: true,
    };
    const wrapper = shallowMount(ImportPanel, {
      global: { stubs: globalStubs },
    });
    await (wrapper.vm as ImportPanelVm).onImportDrawing(true);
    expect(drawingImport.importSwissgeoDrawing).toHaveBeenCalledWith(false);
  });

  it("shows an error toast and retains the URL when the import fails", async () => {
    drawingImport.url.value = "https://drawings.test/drawing";
    drawingImport.swissGeoUrlValidation.value = {
      isValid: true,
      drawingId: "drawing",
      adminId: "",
      adminIdProvided: false,
    };
    drawingImport.importSwissgeoDrawing.mockRejectedValueOnce(
      new Error("Offline"),
    );
    const wrapper = shallowMount(ImportPanel, {
      global: { stubs: globalStubs },
    });
    await (wrapper.vm as ImportPanelVm).onImportDrawing();
    expect(toastAdd).toHaveBeenCalledWith(
      expect.objectContaining({ color: "error", title: "Offline" }),
    );
    expect(drawingImport.url.value).toBe("https://drawings.test/drawing");
  });

  it("triggers a legacy import from the import button for legacy links", async () => {
    drawingImport.url.value = "https://map.geo.admin.ch/#/map";
    drawingImport.isUrlOnValidLegacyDomain.value = true;
    const wrapper = shallowMount(ImportPanel, {
      global: { stubs: globalStubs },
    });
    (wrapper.vm as ImportPanelVm).activeTab = "drawing";
    await wrapper.vm.$nextTick();
    await wrapper.get('[data-testid="import-submit-button"]').trigger("click");
    expect(drawingImport.importLegacyDrawing).toHaveBeenCalledOnce();
    expect(drawingImport.importSwissgeoDrawing).not.toHaveBeenCalled();
  });

  it("imports as admin from the import button when the link carries an admin id", async () => {
    drawingImport.url.value = "https://drawings.test/drawing#admin";
    drawingImport.swissGeoUrlValidation.value = {
      isValid: true,
      drawingId: "drawing",
      adminId: "admin",
      adminIdProvided: true,
    };
    const wrapper = shallowMount(ImportPanel, {
      global: { stubs: globalStubs },
    });
    (wrapper.vm as ImportPanelVm).activeTab = "drawing";
    await wrapper.vm.$nextTick();
    await wrapper.get('[data-testid="import-submit-button"]').trigger("click");
    expect(drawingImport.importSwissgeoDrawing).toHaveBeenCalledWith(true);
    expect(drawingImport.importLegacyDrawing).not.toHaveBeenCalled();
  });

  it("imports as non-admin from the import button for links without an admin id", async () => {
    drawingImport.url.value = "https://drawings.test/drawing";
    drawingImport.swissGeoUrlValidation.value = {
      isValid: true,
      drawingId: "drawing",
      adminId: "",
      adminIdProvided: false,
    };
    const wrapper = shallowMount(ImportPanel, {
      global: { stubs: globalStubs },
    });
    (wrapper.vm as ImportPanelVm).activeTab = "drawing";
    await wrapper.vm.$nextTick();
    await wrapper.get('[data-testid="import-submit-button"]').trigger("click");
    expect(drawingImport.importSwissgeoDrawing).toHaveBeenCalledWith(false);
  });

  it("binds the drawing replacement dialog to the import state", () => {
    const wrapper = shallowMount(ImportPanel, {
      global: { stubs: globalStubs },
    });

    const dialog = wrapper.get(
      '[data-testid="drawing-replace-confirm-dialog"]',
    );
    expect(dialog.attributes("title")).toBe(
      "toolbox.import.drawingReplaceConfirmTitle",
    );
    expect(dialog.attributes("data-note")).toBe(
      "toolbox.import.drawingReplaceConfirmTemporaryNote",
    );
  });

  it("adds the sync note to the dialog for swissgeo admin imports", () => {
    noteVariant.value = "adminSync";
    const wrapper = shallowMount(ImportPanel, {
      global: { stubs: globalStubs },
    });

    const note = wrapper
      .get('[data-testid="drawing-replace-confirm-dialog"]')
      .attributes("data-note");
    expect(note).toContain("toolbox.import.drawingReplaceConfirmTemporaryNote");
    expect(note).toContain("toolbox.import.drawingReplaceConfirmAdminNote");
    expect(note).not.toContain(
      "toolbox.import.drawingReplaceConfirmLegacyAdminNote",
    );
  });

  it("adds the copy note to the dialog for legacy admin links", () => {
    noteVariant.value = "legacyCopy";
    const wrapper = shallowMount(ImportPanel, {
      global: { stubs: globalStubs },
    });

    const note = wrapper
      .get('[data-testid="drawing-replace-confirm-dialog"]')
      .attributes("data-note");
    expect(note).toContain("toolbox.import.drawingReplaceConfirmTemporaryNote");
    expect(note).toContain(
      "toolbox.import.drawingReplaceConfirmLegacyAdminNote",
    );
    expect(note).not.toContain("toolbox.import.drawingReplaceConfirmAdminNote");
  });

  it("omits the extra notes for regular links", () => {
    const wrapper = shallowMount(ImportPanel, {
      global: { stubs: globalStubs },
    });

    const note = wrapper
      .get('[data-testid="drawing-replace-confirm-dialog"]')
      .attributes("data-note");
    expect(note).toContain("toolbox.import.drawingReplaceConfirmTemporaryNote");
    expect(note).not.toContain("toolbox.import.drawingReplaceConfirmAdminNote");
    expect(note).not.toContain(
      "toolbox.import.drawingReplaceConfirmLegacyAdminNote",
    );
  });

  it("forwards dialog decisions to resolveConfirm", () => {
    const wrapper = shallowMount(ImportPanel, {
      global: { stubs: globalStubs },
    });

    wrapper.getComponent({ name: "ConfirmDialog" }).vm.$emit("confirm");
    expect(resolveConfirmMock).toHaveBeenCalledWith(true);

    wrapper.getComponent({ name: "ConfirmDialog" }).vm.$emit("cancel");
    expect(resolveConfirmMock).toHaveBeenCalledWith(false);
  });

  describe("enabled sources", () => {
    function mountPanel() {
      const wrapper = shallowMount(ImportPanel, {
        global: { stubs: globalStubs },
      });
      const tabs = wrapper.getComponent({ name: "UTabs" });
      return {
        wrapper,
        active: tabs.props("modelValue"),
        sources: (tabs.props("items") as { value: string }[]).map(
          ({ value }) => value,
        ),
        unavailable: (
          tabs.props("items") as {
            value: string;
            disabled?: boolean;
            isUnavailable: boolean;
          }[]
        )
          .filter(({ isUnavailable }) => isUnavailable)
          .map(({ value }) => value),
        // A disabled tab would swallow the tap that shows why it is unavailable
        disabled: (tabs.props("items") as { disabled?: boolean }[]).filter(
          ({ disabled }) => disabled,
        ),
        tabs,
      };
    }

    it("offers all sources, none disabled when all are enabled", () => {
      const { wrapper, active, sources, unavailable } = mountPanel();

      expect(sources).toEqual(["file", "link", "drawing"]);
      expect(unavailable).toEqual([]);
      expect(active).toBe("file");
      expect(wrapper.text()).toContain("toolbox.import.description");
    });

    it("still lists the sources that are not enabled, but unavailable", () => {
      disabledFlags.add("tools.enableImportLink");
      disabledFlags.add("tools.enableImportDrawing");
      const { wrapper, sources, unavailable, disabled } = mountPanel();

      expect(sources).toEqual(["file", "link", "drawing"]);
      expect(unavailable).toEqual(["link", "drawing"]);
      expect(disabled).toEqual([]);
      expect(wrapper.text()).toContain("toolbox.import.description");
    });

    it("does not switch to an unavailable source", async () => {
      disabledFlags.add("tools.enableImportLink");
      const { tabs } = mountPanel();

      await tabs.vm.$emit("update:modelValue", "link");
      expect(tabs.props("modelValue")).toBe("file");

      await tabs.vm.$emit("update:modelValue", "drawing");
      expect(tabs.props("modelValue")).toBe("drawing");
    });

    it("starts on the first enabled source", () => {
      disabledFlags.add("tools.enableImportFile");

      expect(mountPanel().active).toBe("link");
    });
  });

  describe("submit button", () => {
    function mountPanel() {
      const wrapper = shallowMount(ImportPanel, {
        global: { stubs: globalStubs },
      });
      return {
        wrapper,
        vm: wrapper.vm as ImportPanelVm,
        submit: () => wrapper.get('[data-testid="import-submit-button"]'),
      };
    }

    it("imports the selected file on the file tab", async () => {
      const { vm, submit } = mountPanel();
      expect(submit().attributes("disabled")).toBeDefined();

      const file = new File(["test"], "test.kml");
      vm.selectedFile = file;
      await nextTick();
      expect(submit().attributes("disabled")).toBeUndefined();
      await submit().trigger("click");

      expect(importFileSpy).toHaveBeenCalledExactlyOnceWith(file);
      expect(importFileUrlSpy).not.toHaveBeenCalled();
    });

    it("imports only the link on the link tab, also with a file selected", async () => {
      const { vm, submit } = mountPanel();
      vm.selectedFile = new File(["test"], "test.kml");
      vm.activeTab = "link";
      await nextTick();
      expect(submit().attributes("disabled")).toBeDefined();

      vm.fileUrl = "https://example.com/data.kml";
      await nextTick();
      await submit().trigger("click");

      expect(importFileUrlSpy).toHaveBeenCalledExactlyOnceWith(
        "https://example.com/data.kml",
      );
      expect(importFileSpy).not.toHaveBeenCalled();
    });

    it("stays disabled on the drawing tab for an invalid link", async () => {
      const { vm, submit } = mountPanel();
      drawingImport.url.value = "https://example.com";
      vm.activeTab = "drawing";
      await nextTick();

      expect(submit().attributes("disabled")).toBeDefined();
    });
  });

  describe("tab contents", () => {
    function mountPanel() {
      const slot = { template: "<div><slot /></div>" };
      return shallowMount(ImportPanel, {
        global: {
          stubs: {
            ...globalStubs,
            FeatureFlagWrapper: slot,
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
            UInput: {
              props: ["modelValue"],
              emits: ["update:modelValue"],
              template:
                "<input @input=\"$emit('update:modelValue', $event.target.value)\" />",
            },
            UTabs: {
              props: ["items", "modelValue"],
              template:
                '<div><template v-for="item in items" :key="item.value"><slot :item="item" /><slot :name="item.slot" /></template></div>',
            },
          },
        },
      });
    }

    it("accepts and lists the supported formats", async () => {
      const wrapper = mountPanel();
      const upload = wrapper.getComponent({ name: "UFileUpload" });

      expect(upload.props("accept")).toBe(
        ".kml,.kmz,.gpx,.geojson,.json,.tif,.tiff",
      );
      expect(upload.text()).toContain(
        ".kml, .kmz, .gpx, .geojson, .json, .tif, .tiff",
      );

      const file = new File(["test"], "test.gpx");
      upload.vm.$emit("update:modelValue", file);
      await nextTick();
      await wrapper
        .get('[data-testid="import-submit-button"]')
        .trigger("click");
      expect(importFileSpy).toHaveBeenCalledExactlyOnceWith(file);
    });

    it("takes the link to a file", async () => {
      const wrapper = mountPanel();

      await wrapper
        .get('[data-testid="file-url-input"]')
        .setValue("https://example.com/data.kml");

      expect((wrapper.vm as ImportPanelVm).fileUrl).toBe(
        "https://example.com/data.kml",
      );
    });

    it("tells why a drawing link cannot be imported", async () => {
      const wrapper = mountPanel();
      const invalidUrl = "toolbox.import.errorMessages.invalidDrawingUrl";
      const invalidAdmin = "toolbox.import.errorMessages.invalidDrawingAdminId";
      expect(wrapper.text()).not.toContain(invalidUrl);

      await wrapper
        .get('[data-testid="drawing-url-input"]')
        .setValue("https://example.com");
      expect(wrapper.text()).toContain(invalidUrl);

      drawingImport.swissGeoUrlValidation.value = {
        isValid: true,
        drawingId: "id",
        adminId: "",
        adminIdProvided: true,
      };
      await nextTick();
      expect(wrapper.text()).not.toContain(invalidUrl);
      expect(wrapper.text()).toContain(invalidAdmin);
    });
  });

  describe("file size warning", () => {
    async function selectFileOfSize(megabytes: number) {
      const wrapper = shallowMount(ImportPanel, {
        global: { stubs: globalStubs },
      });
      const file = new File(["test"], "test.kml");
      Object.defineProperty(file, "size", { value: megabytes * 1024 * 1024 });
      (wrapper.vm as ImportPanelVm).selectedFile = file;
      await nextTick();
      return { wrapper, file };
    }

    it("warns about a file above 500 MB but still imports it", async () => {
      const { wrapper, file } = await selectFileOfSize(501);

      expect(toastAdd).toHaveBeenCalledExactlyOnceWith({
        color: "warning",
        title: "toolbox.import.errorMessages.fileSizeWarning",
      });

      await wrapper
        .get('[data-testid="import-submit-button"]')
        .trigger("click");
      expect(importFileSpy).toHaveBeenCalledExactlyOnceWith(file);
    });

    it("does not warn about a file of 500 MB", async () => {
      await selectFileOfSize(500);

      expect(toastAdd).not.toHaveBeenCalled();
    });
  });

  it("asks to close from the cancel button and the close button", async () => {
    const wrapper = shallowMount(ImportPanel, {
      global: { stubs: globalStubs },
    });

    await wrapper.get('[data-testid="import-cancel-button"]').trigger("click");
    wrapper.getComponent({ name: "UAlert" }).vm.$emit("update:open", false);

    expect(wrapper.emitted("close")).toHaveLength(2);
  });

  describe("in the mobile drawer", () => {
    function mountInDrawer() {
      return shallowMount(ImportPanel, {
        props: { inDrawer: true },
        global: { stubs: globalStubs },
      });
    }

    it("opens in a drawer of its own, with the buttons in its footer", () => {
      const wrapper = mountInDrawer();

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
      const wrapper = mountInDrawer();

      await wrapper.get('[data-testid="import-back-button"]').trigger("click");
      await wrapper
        .get('[data-testid="import-cancel-button"]')
        .trigger("click");

      expect(wrapper.emitted("back")).toHaveLength(1);
      expect(wrapper.emitted("close")).toHaveLength(1);
    });

    it("picks the file from a button and names the chosen file", async () => {
      const open = vi.fn();
      const removeFile = vi.fn();
      const wrapper = shallowMount(ImportPanel, {
        props: { inDrawer: true },
        global: {
          stubs: {
            ...globalStubs,
            FeatureFlagWrapper: { template: "<div><slot /></div>" },
            UButton: {
              emits: ["click"],
              template: "<button @click=\"$emit('click')\"><slot /></button>",
            },
            UFormField: {
              props: ["label", "help"],
              template: "<div>{{ help }}<slot /></div>",
            },
            UFileUpload: {
              name: "UFileUpload",
              setup: () => ({ open, removeFile }),
              template:
                '<div><slot :open="open" :remove-file="removeFile" /></div>',
            },
            UTabs: {
              props: ["items"],
              template:
                '<div><template v-for="item in items" :key="item.value"><slot :name="item.slot" /></template></div>',
            },
          },
        },
      });
      const fileTab = wrapper.getComponent({ name: "UFileUpload" });

      expect(wrapper.text()).toContain(
        "toolbox.import.acceptedFormats: .kml, .kmz, .gpx, .geojson, .json, .tif, .tiff",
      );
      await fileTab
        .get('[data-testid="import-file-choose-button"]')
        .trigger("click");
      expect(open).toHaveBeenCalled();
      expect(
        wrapper.find('[data-testid="import-selected-file"]').exists(),
      ).toBe(false);

      (wrapper.vm as ImportPanelVm).selectedFile = new File(["x"], "a.kml");
      await nextTick();

      const selected = wrapper.get('[data-testid="import-selected-file"]');
      expect(selected.text()).toBe("a.kml");
      await selected.get("button").trigger("click");
      expect(removeFile).toHaveBeenCalled();
    });
  });
});
