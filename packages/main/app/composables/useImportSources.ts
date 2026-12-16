import type { FeatureFlagPath } from "@/composables/useFeatureFlags";

const SOURCE_FLAGS = {
  file: "tools.enableImportFile",
  link: "tools.enableImportLink",
  drawing: "tools.enableImportDrawing",
} as const satisfies Record<string, FeatureFlagPath>;

export type ImportSource = keyof typeof SOURCE_FLAGS;

export function useImportSources() {
  const { isEnabled } = useFeatureFlags();

  return computed(() =>
    (Object.keys(SOURCE_FLAGS) as ImportSource[]).filter((source) =>
      isEnabled(SOURCE_FLAGS[source]),
    ),
  );
}
