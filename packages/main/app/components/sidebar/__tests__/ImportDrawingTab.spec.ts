import { mockNuxtImport } from "@nuxt/test-utils/runtime";
import { shallowMount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";

import type { SwissgeoUrlValidationResult } from "@/composables/useImportDrawing";

import ImportDrawingTab from "@/components/sidebar/import/ImportDrawingTab.vue";

const { drawingImport } = await vi.hoisted(async () => {
  const { ref } = await import("vue");
  return {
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
      isConfirmModalOpen: ref(false),
      noteVariant: ref<"temporary" | "adminSync" | "legacyCopy">("temporary"),
      resolveConfirm: vi.fn(),
    },
  };
});
vi.mock("@/composables/useImportDrawing", () => ({
  useImportDrawing: () => drawingImport,
}));

vi.mock("vue-i18n", () => ({
  useI18n: () => ({ t: (key: string) => key }),
}));

const toastAdd = vi.fn();
mockNuxtImport("useToaster", () => () => ({ add: toastAdd }));

const stubs = {
  UFormField: { template: "<div><slot /></div>" },
  UInput: {
    props: ["modelValue"],
    emits: ["update:modelValue"],
    template:
      '<input :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" />',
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
};

function mountTab() {
  return shallowMount(ImportDrawingTab, { global: { stubs } });
}

function validSwissgeoLink(adminId = "", adminIdProvided = !!adminId) {
  drawingImport.url.value = `https://drawings.test/drawing${adminId ? `#${adminId}` : ""}`;
  drawingImport.swissGeoUrlValidation.value = {
    isValid: true,
    drawingId: "drawing",
    adminId,
    adminIdProvided,
  };
}

describe("ImportDrawingTab.vue", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    drawingImport.url.value = "";
    drawingImport.isLoading.value = false;
    drawingImport.errorMessage.value = "";
    drawingImport.successMessage.value = "";
    drawingImport.isCheckingUrl.value = false;
    drawingImport.isUrlOnValidLegacyDomain.value = false;
    drawingImport.swissGeoUrlValidation.value = {
      isValid: false,
      drawingId: "",
      adminId: "",
      adminIdProvided: false,
    };
    drawingImport.isConfirmModalOpen.value = false;
    drawingImport.noteVariant.value = "temporary";
  });

  describe("import", () => {
    it("imports legacy drawings through the legacy importer", async () => {
      drawingImport.url.value = "https://map.geo.admin.ch/#/map";
      drawingImport.isUrlOnValidLegacyDomain.value = true;
      const wrapper = mountTab();
      expect(wrapper.vm.canImport).toBe(true);

      await wrapper.vm.submit();

      expect(drawingImport.importLegacyDrawing).toHaveBeenCalledOnce();
      expect(drawingImport.importSwissgeoDrawing).not.toHaveBeenCalled();
    });

    it.each([
      ["as admin when the link carries an admin id", "admin", true],
      ["read-only for a link without an admin id", "", false],
    ])("imports a Swissgeo drawing %s", async (_case, adminId, asAdmin) => {
      validSwissgeoLink(adminId);
      const wrapper = mountTab();

      await wrapper.vm.submit();

      expect(drawingImport.importSwissgeoDrawing).toHaveBeenCalledWith(asAdmin);
      expect(drawingImport.importLegacyDrawing).not.toHaveBeenCalled();
      expect(drawingImport.url.value).toBe("");
    });

    it("falls back to a read-only import when admin auth is unavailable", async () => {
      validSwissgeoLink("", true);

      await mountTab().vm.submit();

      expect(drawingImport.importSwissgeoDrawing).toHaveBeenCalledWith(false);
    });

    it("shows an error toast and retains the URL when the import fails", async () => {
      validSwissgeoLink();
      drawingImport.importSwissgeoDrawing.mockRejectedValueOnce(
        new Error("Offline"),
      );

      await mountTab().vm.submit();

      expect(toastAdd).toHaveBeenCalledWith({
        color: "error",
        title: "Offline",
      });
      expect(drawingImport.url.value).toBe("https://drawings.test/drawing");
    });

    it("cannot import an invalid link", () => {
      drawingImport.url.value = "https://example.com";

      expect(mountTab().vm.canImport).toBe(false);
    });

    it("tells the messages of the importer", async () => {
      mountTab();

      drawingImport.errorMessage.value = "Failed";
      drawingImport.successMessage.value = "Imported";
      await nextTick();

      expect(toastAdd).toHaveBeenCalledWith({
        color: "error",
        title: "Failed",
      });
      expect(toastAdd).toHaveBeenCalledWith({
        color: "success",
        title: "Imported",
      });
    });
  });

  it("tells why a drawing link cannot be imported", async () => {
    const wrapper = mountTab();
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

  describe("replacement dialog", () => {
    function dialogNote() {
      return mountTab()
        .get('[data-testid="drawing-replace-confirm-dialog"]')
        .attributes("data-note");
    }

    it("binds the dialog to the import state", () => {
      const dialog = mountTab().get(
        '[data-testid="drawing-replace-confirm-dialog"]',
      );

      expect(dialog.attributes("title")).toBe(
        "toolbox.import.drawingReplaceConfirmTitle",
      );
      expect(dialog.attributes("data-note")).toBe(
        "toolbox.import.drawingReplaceConfirmTemporaryNote",
      );
    });

    it("adds the sync note for swissgeo admin imports", () => {
      drawingImport.noteVariant.value = "adminSync";
      const note = dialogNote();

      expect(note).toContain(
        "toolbox.import.drawingReplaceConfirmTemporaryNote",
      );
      expect(note).toContain("toolbox.import.drawingReplaceConfirmAdminNote");
      expect(note).not.toContain(
        "toolbox.import.drawingReplaceConfirmLegacyAdminNote",
      );
    });

    it("adds the copy note for legacy admin links", () => {
      drawingImport.noteVariant.value = "legacyCopy";
      const note = dialogNote();

      expect(note).toContain(
        "toolbox.import.drawingReplaceConfirmTemporaryNote",
      );
      expect(note).toContain(
        "toolbox.import.drawingReplaceConfirmLegacyAdminNote",
      );
      expect(note).not.toContain(
        "toolbox.import.drawingReplaceConfirmAdminNote",
      );
    });

    it("forwards the decisions to resolveConfirm", () => {
      const dialog = mountTab().getComponent({ name: "ConfirmDialog" });

      dialog.vm.$emit("confirm");
      expect(drawingImport.resolveConfirm).toHaveBeenCalledWith(true);

      dialog.vm.$emit("cancel");
      expect(drawingImport.resolveConfirm).toHaveBeenCalledWith(false);
    });
  });
});
