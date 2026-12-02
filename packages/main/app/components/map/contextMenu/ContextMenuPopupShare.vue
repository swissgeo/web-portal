<script setup lang="ts">
import { useClipboard } from "@vueuse/core";

const SHARE_URL = "https://map.geo.admin.ch/?...";

const { copy, copied } = useClipboard();
</script>

<template>
  <div class="flex items-center justify-between gap-4 px-4 py-3">
    <span class="text-sm text-gray-700" data-testid="context-menu-share-url">
      {{ SHARE_URL }}
    </span>
    <UButton
      :icon="copied ? 'i-lucide-check' : 'i-lucide-copy'"
      :class="copied ? 'text-green-500' : ''"
      color="primary"
      variant="ghost"
      square
      size="xs"
      data-testid="context-menu-share-copy"
      @click="copy(SHARE_URL)"
    />
  </div>
</template>
