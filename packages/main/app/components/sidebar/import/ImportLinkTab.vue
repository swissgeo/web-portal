<script setup lang="ts">
import { useFileImport } from "~/composables/useFileImport";
import { getUrlFileName, SUPPORTED_FILE_FORMATS } from "~/utils/urlDetection";
import { useI18n } from "vue-i18n";

import { useImportFeedback } from "./useImportFeedback";

const { t } = useI18n();
const { importFileUrl } = useFileImport();
const { isImporting, runImport, showToast } = useImportFeedback();

const urlFormats = SUPPORTED_FILE_FORMATS.join(", ");

const fileUrl = ref("");

const canImport = computed(() => !isImporting.value && !!fileUrl.value.trim());

async function submit() {
  const url = fileUrl.value.trim();
  if (!url) {
    showToast("error", t("toolbox.import.errorMessages.noUrlEntered"));
    return;
  }
  if (await runImport(() => importFileUrl(url), getUrlFileName(url))) {
    fileUrl.value = "";
  }
}

defineExpose({ canImport, isImporting, submit });
</script>

<template>
  <UFormField
    :label="t('toolbox.import.fileUrlLabel')"
    :description="t('toolbox.import.fileUrlFormats', { formats: urlFormats })"
    :ui="{ container: 'mt-1' }"
  >
    <UInput
      v-model="fileUrl"
      type="url"
      class="w-full"
      :placeholder="t('toolbox.import.fileUrlPlaceholder')"
      :disabled="isImporting"
      data-testid="file-url-input"
    />
  </UFormField>
</template>
