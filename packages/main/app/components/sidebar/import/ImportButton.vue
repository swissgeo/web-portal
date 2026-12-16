<script setup lang="ts">
import { useI18n } from "vue-i18n";

import FeatureFlagWrapper from "@/components/toolbox/toolboxButtons/FeatureFlagWrapper.vue";

const { t } = useI18n();
const { isEnabled } = useFeatureFlags();

const open = defineModel<boolean>("open", { default: false });
</script>

<template>
  <FeatureFlagWrapper
    :feature-flag-enabled="isEnabled('tools.enableImport')"
    v-slot="{ isDisabled }"
  >
    <UButton
      size="xl"
      icon="i-lucide-upload"
      variant="outline"
      color="neutral"
      class="w-full justify-center"
      :label="t('toolbox.import.buttonTitle')"
      :disabled="isDisabled"
      :aria-expanded="open"
      data-testid="sidebar-import-button"
      @click="open = !open"
    />
  </FeatureFlagWrapper>
</template>
