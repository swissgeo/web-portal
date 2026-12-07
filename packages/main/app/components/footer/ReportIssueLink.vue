<script setup lang="ts">
import { createReusableTemplate } from "@vueuse/core";
import { useI18n } from "vue-i18n";

import ReportIssue from "./reportIssue/ReportIssue.vue";

const { t } = useI18n();
const isDesktop = useIsDesktop();
const { isEnabled } = useFeatureFlags();
const { reportIssuePortalUrl } = useRuntimeConfig().public;
const [RegisterTemplate, ReuseTemplate] = createReusableTemplate();

const displayReportIssueForm = ref(false);
</script>
<template>
  <ClientOnly>
    <UButton
      v-if="!isEnabled('enableReportIssueForm')"
      variant="link"
      color="error"
      size="sm"
      class="gap-1.5 px-0 py-space-2xs leading-small-text font-bold hover:text-error-800 active:text-error-950 dark:hover:text-error-300 dark:active:text-error-100"
      :to="reportIssuePortalUrl"
      target="_blank"
      external
    >
      <UIcon name="i-lucide-triangle-alert" class="size-footer-icon shrink-0" />
      {{ t("footer.reportIssue.buttonTitle") }}
    </UButton>
    <template v-else>
      <RegisterTemplate>
        <ReportIssue @close="displayReportIssueForm = false" />
      </RegisterTemplate>
      <div
        v-if="displayReportIssueForm && isDesktop"
        class="absolute right-24 bottom-full mb-2 w-96"
      >
        <ReuseTemplate />
      </div>

      <UDrawer
        v-if="displayReportIssueForm && !isDesktop"
        :default-open="true"
        :modal="false"
        @close="displayReportIssueForm = false"
        :ui="{
          content: !isDesktop ? 'rounded-none' : '',
        }"
      >
        <template #body>
          <ReuseTemplate />
        </template>
      </UDrawer>
      <UButton
        variant="link"
        color="error"
        size="sm"
        class="gap-1.5 px-0 py-space-2xs leading-small-text font-bold hover:text-error-800 active:text-error-950 dark:hover:text-error-300 dark:active:text-error-100"
        @click="displayReportIssueForm = true"
      >
        <UIcon
          name="i-lucide-triangle-alert"
          class="size-footer-icon shrink-0"
        />
        {{ t("footer.reportIssue.buttonTitle") }}
      </UButton>
    </template>
  </ClientOnly>
</template>
