<script setup lang="ts">
import { useI18n } from "vue-i18n";

import { useImportFeedback } from "./useImportFeedback";

const { t } = useI18n();
const { showToast } = useImportFeedback();
const {
  url,
  isLoading: isImporting,
  errorMessage,
  successMessage,
  importLegacyDrawing,
  importSwissgeoDrawing,
  swissGeoUrlValidation,
  isCheckingUrl,
  isUrlOnValidLegacyDomain,
  isConfirmModalOpen,
  noteVariant,
  resolveConfirm,
} = useImportDrawing();

const canImport = computed(
  () =>
    !isImporting.value &&
    !!url.value.trim() &&
    !isCheckingUrl.value &&
    (isUrlOnValidLegacyDomain.value || swissGeoUrlValidation.value.isValid),
);

const confirmNote = computed(() => {
  const temporaryNote = t("toolbox.import.drawingReplaceConfirmTemporaryNote");
  if (noteVariant.value === "adminSync") {
    return `${temporaryNote} ${t("toolbox.import.drawingReplaceConfirmAdminNote")}`;
  }
  if (noteVariant.value === "legacyCopy") {
    return `${temporaryNote} ${t("toolbox.import.drawingReplaceConfirmLegacyAdminNote")}`;
  }
  return temporaryNote;
});

watch(errorMessage, (message) => message && showToast("error", message));
watch(successMessage, (message) => message && showToast("success", message));

async function submit() {
  // Opening a link that does not come from SwissGeo should trigger the importLegacyDrawing function
  if (!swissGeoUrlValidation.value.isValid) {
    await importLegacyDrawing();
    return;
  }

  try {
    // An admin id in the link imports the drawing as its owner
    await importSwissgeoDrawing(!!swissGeoUrlValidation.value.adminId);
    url.value = "";
  } catch (error) {
    showToast(
      "error",
      error instanceof Error
        ? error.message
        : t("toolbox.import.errorMessages.generalError"),
    );
  }
}

defineExpose({ canImport, isImporting, submit });
</script>

<template>
  <UFormField :label="t('toolbox.import.drawingUrlLabel')">
    <UInput
      v-model="url"
      type="text"
      class="w-full"
      :placeholder="t('toolbox.import.urlPlaceholder')"
      :disabled="isImporting"
      data-testid="drawing-url-input"
    />
  </UFormField>
  <div aria-live="polite">
    <ul v-if="url.trim() && !isCheckingUrl" class="mt-2 space-y-1 text-sm">
      <li
        v-if="!swissGeoUrlValidation.isValid && !isUrlOnValidLegacyDomain"
        class="flex items-center gap-2"
      >
        <span
          aria-hidden="true"
          class="size-2 shrink-0 rounded-full bg-error"
        />
        {{ t("toolbox.import.errorMessages.invalidDrawingUrl") }}
      </li>
      <li
        v-else-if="
          swissGeoUrlValidation.adminIdProvided &&
          !swissGeoUrlValidation.adminId
        "
        class="flex items-center gap-2"
      >
        <span
          aria-hidden="true"
          class="size-2 shrink-0 rounded-full bg-orange-500"
        />
        {{ t("toolbox.import.errorMessages.invalidDrawingAdminId") }}
      </li>
    </ul>
  </div>
  <ConfirmDialog
    v-model:open="isConfirmModalOpen"
    :title="t('toolbox.import.drawingReplaceConfirmTitle')"
    :description="t('toolbox.import.drawingReplaceConfirmDescription')"
    :note="confirmNote"
    :confirm-label="t('toolbox.import.drawingReplaceConfirmConfirm')"
    :cancel-label="t('toolbox.import.drawingReplaceConfirmCancel')"
    @confirm="resolveConfirm(true)"
    @cancel="resolveConfirm(false)"
    data-testid="drawing-replace-confirm-dialog"
  />
</template>
