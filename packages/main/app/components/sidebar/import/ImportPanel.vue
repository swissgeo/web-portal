<script setup lang="ts">
import type { ImportSource } from "~/composables/useImportSources";

import { createReusableTemplate } from "@vueuse/core";
import {
  ALL_IMPORT_SOURCES,
  isImportSource,
} from "~/composables/useImportSources";
import { useI18n } from "vue-i18n";

import ResponsivePanel from "@/components/sidebar/ResponsivePanel.vue";
import FeatureFlagWrapper from "@/components/toolbox/toolboxButtons/FeatureFlagWrapper.vue";

import ImportDrawingTab from "./ImportDrawingTab.vue";
import ImportFileTab from "./ImportFileTab.vue";
import ImportLinkTab from "./ImportLinkTab.vue";

const { inDrawer = false } = defineProps<{
  // On mobile the panel is a drawer of its own, opened from the tools drawer
  inDrawer?: boolean;
}>();
const emit = defineEmits<{ close: []; back: [] }>();

const { t } = useI18n();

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

// The tabs stay mounted, so each keeps its input while another one is shown
const tabs = {
  file: useTemplateRef<InstanceType<typeof ImportFileTab>>("fileTab"),
  link: useTemplateRef<InstanceType<typeof ImportLinkTab>>("linkTab"),
  drawing: useTemplateRef<InstanceType<typeof ImportDrawingTab>>("drawingTab"),
} satisfies Record<ImportSource, unknown>;

const isImporting = computed(() =>
  Object.values(tabs).some((tab) => tab.value?.isImporting),
);
const canImport = computed(
  () => !isImporting.value && !!tabs[activeTab.value].value?.canImport,
);

async function onImport() {
  await tabs[activeTab.value].value?.submit();
}

const [DefineContent, Content] = createReusableTemplate();
const [DefineActions, Actions] = createReusableTemplate();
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
        <ImportFileTab ref="fileTab" :inDrawer="inDrawer" />
      </template>
      <template #link>
        <ImportLinkTab ref="linkTab" />
      </template>
      <template #drawing>
        <ImportDrawingTab ref="drawingTab" />
      </template>
    </UTabs>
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
