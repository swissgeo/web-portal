<script setup lang="ts">
import { useFileImport } from "~/composables/useFileImport";
import { SUPPORTED_URL_EXTENSIONS } from "~/utils/urlDetection";
import { useI18n } from "vue-i18n";

import { useImportFeedback } from "./useImportFeedback";

const { t } = useI18n();
const { importFileUrl } = useFileImport();
const { isImporting, runImport, showToast } = useImportFeedback();

const fileUrl = ref("");

const canImport = computed(() => !isImporting.value && !!fileUrl.value.trim());

async function submit() {
  const url = fileUrl.value.trim();
  if (!url) {
    showToast("error", t("toolbox.import.errorMessages.noUrlEntered"));
    return;
  }
  if (await runImport(() => importFileUrl(url), url.split("/").pop() ?? url)) {
    fileUrl.value = "";
  }
}

defineExpose({ canImport, isImporting, submit });
</script>

<template>
  <UFormField
    :label="t('toolbox.import.fileUrlLabel')"
    :help="`${t('toolbox.import.acceptedFormats')}: ${SUPPORTED_URL_EXTENSIONS.join(', ')}`"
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
