<script setup lang="ts">
import type { ImportSource } from "~/composables/useImportSources";

import { createReusableTemplate } from "@vueuse/core";
import { useFileImport } from "~/composables/useFileImport";
import {
  ALL_IMPORT_SOURCES,
  isImportSource,
} from "~/composables/useImportSources";
import { SUPPORTED_URL_EXTENSIONS } from "~/utils/urlDetection";
import { useI18n } from "vue-i18n";

import ResponsivePanel from "@/components/sidebar/ResponsivePanel.vue";
import FeatureFlagWrapper from "@/components/toolbox/toolboxButtons/FeatureFlagWrapper.vue";

const { inDrawer = false } = defineProps<{
  // On mobile the panel is a drawer of its own, opened from the tools drawer
  inDrawer?: boolean;
}>();
const emit = defineEmits<{ close: []; back: [] }>();

const { t } = useI18n();
const toast = useToaster();
const { importFile, importFileUrl } = useFileImport();
const {
  url: urlImportDrawing,
  isLoading: isImportDrawingLoading,
  errorMessage: importDrawingErrorMessage,
  successMessage: importDrawingSuccessMessage,
  importLegacyDrawing,
  importSwissgeoDrawing,
  swissGeoUrlValidation,
  isCheckingUrl,
  isUrlOnValidLegacyDomain,
  isConfirmModalOpen,
  noteVariant,
  resolveConfirm,
} = useImportDrawing();

const selectedFile = ref<File | undefined>();
const isLoading = ref(false);
const errorMessage = ref("");
const successMessage = ref("");
const fileUrl = ref("");
const isFileUrlLoading = ref(false);

const acceptedFileTypes = [
  ".kml",
  ".kmz",
  ".gpx",
  ".geojson",
  ".json",
  ".tif",
  ".tiff",
];

const sources = useImportSources();
const activeTab = ref<ImportSource>(sources.value[0] ?? "file");
// An unavailable tab stays clickable, so a tap reaches its "not available" message.
// A disabled button would swallow the tap and dim the message on mobile.
const selectedTab = computed({
  get: () => activeTab.value,
  set: (tab: string | number) => {
    if (isImportSource(tab) && sources.value.includes(tab)) {
      activeTab.value = tab;
    }
  },
});

const tabLabels = computed<Record<ImportSource, string>>(() => ({
  file: t("toolbox.import.tabFile"),
  link: t("toolbox.import.tabLink"),
  drawing: t("toolbox.import.tabDrawing"),
}));
const items = computed(() =>
  ALL_IMPORT_SOURCES.map((source) => ({
    label: tabLabels.value[source],
    slot: source,
    value: source,
    isUnavailable: !sources.value.includes(source),
  })),
);

const isImporting = computed(
  () =>
    isLoading.value || isFileUrlLoading.value || isImportDrawingLoading.value,
);

const canImport = computed(() => {
  if (isImporting.value) {
    return false;
  }
  switch (activeTab.value) {
    case "file":
      return !!selectedFile.value;
    case "link":
      return !!fileUrl.value.trim();
    case "drawing":
      return (
        !!urlImportDrawing.value.trim() &&
        !isCheckingUrl.value &&
        (isUrlOnValidLegacyDomain.value || swissGeoUrlValidation.value.isValid)
      );
  }
  return false;
});

async function onImport() {
  switch (activeTab.value) {
    case "file":
      await handleImport();
      break;
    case "link":
      await handleFileUrlImport();
      break;
    case "drawing":
      await onImportDrawing(!!swissGeoUrlValidation.value.adminId);
      break;
  }
}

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

const [DefineContent, Content] = createReusableTemplate();
const [DefineActions, Actions] = createReusableTemplate();

function showToast(color: "error" | "success" | "warning", message: string) {
  toast.add({ color, title: message });
}

async function onImportDrawing(asAdmin = false) {
  // Opening a link that does not come from SwissGeo should trigger the importLegacyDrawing function
  if (!swissGeoUrlValidation.value.isValid) {
    await importLegacyDrawing();
    return;
  }

  try {
    await importSwissgeoDrawing(
      !!swissGeoUrlValidation.value.adminId && asAdmin,
    );
    urlImportDrawing.value = "";
  } catch (error) {
    showToast(
      "error",
      error instanceof Error
        ? error.message
        : t("toolbox.import.errorMessages.generalError"),
    );
  }
}

watch(errorMessage, (v) => v && showToast("error", v));
watch(successMessage, (v) => v && showToast("success", v));
watch(importDrawingErrorMessage, (v) => v && showToast("error", v));
watch(importDrawingSuccessMessage, (v) => v && showToast("success", v));
watch(
  selectedFile,
  (file) =>
    file &&
    (file.size > 500 * 1024 * 1024 // trigger a warning if the file size is greater than 500MB
      ? showToast(
          "warning",
          t("toolbox.import.errorMessages.fileSizeWarning", {
            fileSize: (file.size / (1024 * 1024)).toFixed(2),
            maxSize: 500,
          }),
        )
      : null),
);

async function handleImport() {
  if (!selectedFile.value) {
    errorMessage.value = t("toolbox.import.errorMessages.noFileSelected");
    return;
  }

  isLoading.value = true;
  errorMessage.value = "";
  successMessage.value = "";

  try {
    await importFile(selectedFile.value);
    successMessage.value = t("toolbox.import.successMessage", {
      fileName: selectedFile.value.name,
    });
    selectedFile.value = undefined;
  } catch (error) {
    errorMessage.value =
      error instanceof Error
        ? error.message
        : t("toolbox.import.errorMessages.generalError");
  } finally {
    isLoading.value = false;
  }
}

async function handleFileUrlImport() {
  const url = fileUrl.value.trim();
  if (!url) {
    errorMessage.value = t("toolbox.import.errorMessages.noUrlEntered");
    return;
  }

  isFileUrlLoading.value = true;
  errorMessage.value = "";
  successMessage.value = "";

  try {
    await importFileUrl(url);
    successMessage.value = t("toolbox.import.successMessage", {
      fileName: url.split("/").pop() ?? url,
    });
    fileUrl.value = "";
  } catch (error) {
    errorMessage.value =
      error instanceof Error
        ? error.message
        : t("toolbox.import.errorMessages.generalError");
  } finally {
    isFileUrlLoading.value = false;
  }
}
</script>

<template>
  <DefineContent>
    <p class="text-sm font-medium">
      {{ t("toolbox.import.description") }}
    </p>
    <UTabs
      v-model="selectedTab"
      :items="items"
      :unmount-on-hide="false"
      color="neutral"
      variant="link"
      class="mt-4 w-full gap-4"
      :ui="{
        list: 'p-0',
        trigger:
          'px-2 data-[state=active]:text-highlighted data-[state=inactive]:text-primary',
      }"
    >
      <template #default="{ item }">
        <FeatureFlagWrapper
          :feature-flag-enabled="!item.isUnavailable"
          side="bottom"
        >
          <span
            class="truncate"
            :class="{ 'cursor-not-allowed opacity-75': item.isUnavailable }"
            >{{ item.label }}</span
          >
        </FeatureFlagWrapper>
      </template>
      <template #file>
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
            :disabled="isLoading"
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
              :disabled="isLoading"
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
                :disabled="isLoading"
                @click="removeFile()"
              />
            </div>
          </UFileUpload>
          <UFileUpload
            v-else
            v-model="selectedFile"
            color="neutral"
            layout="list"
            :disabled="isLoading"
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
      <template #link>
        <UFormField
          :label="t('toolbox.import.fileUrlLabel')"
          :help="`${t('toolbox.import.acceptedFormats')}: ${SUPPORTED_URL_EXTENSIONS.join(', ')}`"
        >
          <UInput
            v-model="fileUrl"
            type="url"
            class="w-full"
            :placeholder="t('toolbox.import.fileUrlPlaceholder')"
            :disabled="isFileUrlLoading"
            data-testid="file-url-input"
          />
        </UFormField>
      </template>
      <template #drawing>
        <UFormField :label="t('toolbox.import.drawingUrlLabel')">
          <UInput
            v-model="urlImportDrawing"
            type="text"
            class="w-full"
            :placeholder="t('toolbox.import.urlPlaceholder')"
            :disabled="isImportDrawingLoading"
            data-testid="drawing-url-input"
          />
        </UFormField>
        <div aria-live="polite">
          <ul
            v-if="urlImportDrawing.trim() && !isCheckingUrl"
            class="mt-2 space-y-1 text-sm"
          >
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
      </template>
    </UTabs>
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
  </DefineContent>
  <DefineActions>
    <UButton
      color="primary"
      variant="ghost"
      size="xl"
      class="px-3 py-2 text-base"
      :label="t('toolbox.import.cancelImport')"
      data-testid="import-cancel-button"
      @click="emit('close')"
    />
    <UButton
      color="primary"
      variant="solid"
      size="xl"
      :label="t('toolbox.import.buttonTitle')"
      :disabled="!canImport"
      :loading="isImporting"
      data-testid="import-submit-button"
      @click="onImport"
    />
  </DefineActions>

  <ResponsivePanel
    v-if="inDrawer"
    :title="t('toolbox.import.title')"
    :closeLabel="t('toolbox.mobileDrawer.close')"
    :expandLabel="t('toolbox.mobileDrawer.expand')"
    :collapseLabel="t('toolbox.mobileDrawer.collapse')"
    :hasHeader="false"
    @close="emit('close')"
  >
    <div data-testid="import-panel" class="flex flex-col px-4 pb-4">
      <UButton
        color="primary"
        variant="link"
        icon="i-lucide-chevron-left"
        class="self-start px-0"
        :label="t('toolbox.import.back')"
        data-testid="import-back-button"
        @click="emit('back')"
      />
      <h2
        class="flex items-center gap-2 border-b border-default py-3 text-base leading-[1.3] font-semibold text-highlighted"
      >
        <UIcon name="i-lucide-upload" class="size-5 shrink-0" />
        {{ t("toolbox.import.title") }}
      </h2>
      <div class="mt-4 text-default">
        <Content />
      </div>
    </div>
    <template #footer>
      <div
        class="flex items-center justify-between border-t border-default p-4"
      >
        <Actions />
      </div>
    </template>
  </ResponsivePanel>
  <UAlert
    v-else
    data-testid="import-panel"
    :title="t('toolbox.import.title')"
    icon="i-lucide-upload"
    color="neutral"
    variant="outline"
    :close="{ color: 'primary', variant: 'link', size: 'xs', square: true }"
    :ui="{
      root: 'pb-8 ring-accented',
      wrapper: 'gap-4',
      title: 'text-base font-semibold leading-[1.3] text-highlighted',
      description: 'opacity-100 text-default leading-[1.3]',
      // The negative margin gives a larger target without moving the content
      close: '-m-1.5 p-1.5',
    }"
    @update:open="emit('close')"
  >
    <template #description>
      <Content />
      <div class="mt-8 flex items-center justify-between">
        <Actions />
      </div>
    </template>
  </UAlert>
</template>
