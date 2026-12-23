<script lang="ts" setup>
const emit = defineEmits(["click"]);

const { title } = defineProps<{
  title: string;
  isActive: boolean;
  isDisabled: boolean;
  iconName: string;
  iconOnly?: boolean;
}>();
</script>

<template>
  <UButton
    :title="title"
    :aria-label="iconOnly ? title : undefined"
    color="primary"
    variant="ghost"
    :size="iconOnly ? 'sm' : 'md'"
    class="text-accent hover:bg-accent-50 dark:hover:bg-accent-800 hover:text-accent-hover disabled:text-accent-disabled disabled:opacity-100 dark:disabled:text-dimmed"
    :class="{
      'w-14 flex-col gap-0.5 px-1 py-1.5': !iconOnly,
      'max-md:size-11 max-md:justify-center': iconOnly,
      'bg-accent-50 dark:bg-accent-800 text-accent-active': isActive,
    }"
    :disabled="isDisabled"
    @click="emit('click')"
  >
    <UIcon
      v-if="iconName"
      mode="svg"
      :name="`i-lucide-${iconName.toLowerCase()}`"
      :size="20"
    />
    <span v-if="!iconOnly" class="text-[10px] leading-tight font-medium">{{
      title
    }}</span>
  </UButton>
</template>
