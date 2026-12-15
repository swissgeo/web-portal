<script lang="ts" setup>
import { sanitizeHtml } from "~/utils/sanitize";
import { truncateHtml } from "~/utils/truncateHtml";
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";

const { description } = defineProps<{ description: string }>();

const { t } = useI18n();
const isDesktop = useIsDesktop();
const isExpanded = ref(false);

const limit = computed(() => (isDesktop.value ? 1500 : 400));
// The OAR sends the HTML escaped (`&lt;a …&gt;`), so decode it first.
// `&lt;https://…&gt;` is a bare URL, not a tag: keep it as text.
const decoded = computed(() =>
  toText(description.replace(/&lt;(https?:\/\/\S+?)&gt;/g, "$1")),
);
const html = computed(() =>
  sanitizeHtml(decoded.value, t("featureInfo.blockedContent")),
);
const isLong = computed(() => toText(html.value).length > limit.value);
// The short text is the start of the full HTML, so "show more" only adds text
// below and the text above does not move. Sanitizing it again closes its tags.
const shownHtml = computed(() =>
  isLong.value && !isExpanded.value
    ? sanitizeHtml(
        truncateHtml(html.value, limit.value),
        t("featureInfo.blockedContent"),
      )
    : html.value,
);

function toText(value: string): string {
  return (
    new DOMParser().parseFromString(value, "text/html").body.textContent ?? ""
  );
}
</script>

<template>
  <!-- eslint-disable vue/no-v-html -- sanitizeHtml cleans the HTML -->
  <!-- DOMParser and DOMPurify need the browser. -->
  <ClientOnly>
    <div class="flex flex-col items-start gap-space-xs">
      <div
        class="text-base leading-small-text font-medium wrap-anywhere whitespace-pre-line text-default [&_a]:text-primary [&_a]:underline [&_ul]:list-disc [&_ul]:ps-5"
        data-testid="dataset-description"
        v-html="shownHtml"
      />
      <UButton
        v-if="isLong"
        color="primary"
        variant="ghost"
        :icon="isExpanded ? 'i-lucide-chevron-up' : 'i-lucide-chevron-down'"
        :label="isExpanded ? t('dataset.showLess') : t('dataset.showMore')"
        data-testid="dataset-description-toggle"
        @click="isExpanded = !isExpanded"
      />
    </div>
    <template #fallback>
      <USkeleton class="h-24 w-full" />
    </template>
  </ClientOnly>
</template>
