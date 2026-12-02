<script setup lang="ts">
import type { ContextMenuRow } from "~/types/contextMenu";

import { useClipboard } from "@vueuse/core";

const { labelLink, value } = defineProps<ContextMenuRow>();

const { copy, copied } = useClipboard({ legacy: true }); // legacy: true enables document.execCommand fallback for browsers without Clipboard API support
</script>

<template>
  <div
    class="grid grid-cols-[minmax(8.75rem,auto)_minmax(0,1fr)_auto] items-center gap-1.5 p-1 pr-2 text-sm font-medium"
    data-testid="context-menu-row"
  >
    <div class="text-highlighted" data-testid="context-menu-row-label">
      <template v-if="labelLink">
        <UButton
          :to="labelLink"
          target="_blank"
          rel="noopener noreferrer"
          variant="ghost"
          trailingIcon="i-lucide-external-link"
          size="md"
          color="neutral"
          class="text-highlighted"
          :ui="{
            base: 'p-0 hover:bg-transparent',
            trailingIcon: 'text-accent size-4',
          }"
        >
          {{ label }}
        </UButton>
      </template>
      <span v-else>
        {{ label }}
      </span>
    </div>
    <span class="text-accent" data-testid="context-menu-row-value">
      {{ value }}
    </span>
    <UButton
      :icon="copied ? 'i-lucide-check' : 'i-lucide-copy'"
      :class="copied ? 'text-success' : ''"
      color="accent"
      variant="ghost"
      square
      size="xs"
      data-testid="context-menu-row-copy"
      @click="copy(value)"
    />
  </div>
</template>

<style scoped></style>
