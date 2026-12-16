import type { FeatureFlagPath } from "@/composables/useFeatureFlags";

const SOURCE_FLAGS = {
  file: "tools.enableImportFile",
  link: "tools.enableImportLink",
  drawing: "tools.enableImportDrawing",
} as const satisfies Record<string, FeatureFlagPath>;

export type ImportSource = keyof typeof SOURCE_FLAGS;

export const ALL_IMPORT_SOURCES = Object.keys(SOURCE_FLAGS) as ImportSource[];

export function useImportSources() {
  const { isEnabled } = useFeatureFlags();

  return computed(() =>
    ALL_IMPORT_SOURCES.filter((source) => isEnabled(SOURCE_FLAGS[source])),
  );
}
