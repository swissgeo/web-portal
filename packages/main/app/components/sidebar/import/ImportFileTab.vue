<script setup lang="ts">
import { useFileImport } from "~/composables/useFileImport";
import { SUPPORTED_FILE_EXTENSIONS } from "~/utils/urlDetection";
import { useI18n } from "vue-i18n";

import { useImportFeedback } from "./useImportFeedback";

const { inDrawer = false } = defineProps<{
  // A phone has no files to drop, so the drawer offers a button to pick one
  inDrawer?: boolean;
}>();

const { t } = useI18n();
const { importFile } = useFileImport();
const { isImporting, runImport, showToast } = useImportFeedback();

const acceptedFileTypes = SUPPORTED_FILE_EXTENSIONS.map((ext) => `.${ext}`);
const WARNING_SIZE_MB = 500;

const selectedFile = ref<File | undefined>();

const canImport = computed(() => !isImporting.value && !!selectedFile.value);

// Everything stays local, so a large file only gets a warning
watch(selectedFile, (file) => {
  if (file && file.size > WARNING_SIZE_MB * 1024 * 1024) {
    showToast(
      "warning",
      t("toolbox.import.errorMessages.fileSizeWarning", {
        fileSize: (file.size / (1024 * 1024)).toFixed(2),
        maxSize: WARNING_SIZE_MB,
      }),
    );
  }
});

async function submit() {
  const file = selectedFile.value;
  if (!file) {
    showToast("error", t("toolbox.import.errorMessages.noFileSelected"));
    return;
  }
  if (await runImport(() => importFile(file), file.name)) {
    selectedFile.value = undefined;
  }
}

defineExpose({ canImport, isImporting, submit });
</script>

<template>
  <UFormField
    :label="t('toolbox.import.fileLabel')"
    :help="
      inDrawer
        ? `${t('toolbox.import.acceptedFormats')}: ${acceptedFileTypes.join(', ')}`
        : undefined
    "
    :ui="{ container: 'mt-1' }"
  >
    <UFileUpload
      v-if="inDrawer"
      v-model="selectedFile"
      v-slot="{ open, removeFile }"
      color="neutral"
      layout="list"
      :dropzone="false"
      :disabled="isImporting"
      :accept="acceptedFileTypes.join(',')"
      class="w-full"
      data-testid="import-file-input"
    >
      <UButton
        color="primary"
        variant="outline"
        size="xl"
        icon="i-lucide-upload"
        :label="t('toolbox.import.fileChoose')"
        :disabled="isImporting"
        data-testid="import-file-choose-button"
        @click="open()"
      />
      <div
        v-if="selectedFile"
        class="mt-2 flex items-center gap-2 text-sm"
        data-testid="import-selected-file"
      >
        <UIcon name="i-lucide-file" class="size-4 shrink-0 text-muted" />
        <span class="min-w-0 truncate">{{ selectedFile.name }}</span>
        <UButton
          color="neutral"
          variant="link"
          size="sm"
          icon="i-lucide-x"
          :aria-label="t('toolbox.import.removeFile')"
          :disabled="isImporting"
          @click="removeFile()"
        />
      </div>
    </UFileUpload>
    <UFileUpload
      v-else
      v-model="selectedFile"
      color="neutral"
      layout="list"
      :disabled="isImporting"
      :accept="acceptedFileTypes.join(',')"
      class="w-full"
      data-testid="import-file-input"
    >
      <template #leading>
        <UAvatar icon="i-lucide-upload" size="2xs" />
      </template>
      <template #label>
        {{ t("toolbox.import.fileDrop") }}
        <span
          class="font-semibold text-primary underline decoration-[1.5px] underline-offset-[5px]"
          >{{ t("toolbox.import.fileBrowse") }}</span
        >
      </template>
      <template #description>
        {{ t("toolbox.import.acceptedFormats") }}<br />
        {{ acceptedFileTypes.join(", ") }}
      </template>
    </UFileUpload>
  </UFormField>
</template>
