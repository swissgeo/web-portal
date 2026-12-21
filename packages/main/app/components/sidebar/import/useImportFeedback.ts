import { useI18n } from "vue-i18n";

/**
 * Runs an import of the import panel, with its loading state and the toast
 * that tells how it went.
 */
export function useImportFeedback() {
  const { t } = useI18n();
  const toast = useToaster();
  const isImporting = ref(false);

  function showToast(color: "error" | "success" | "warning", title: string) {
    toast.add({ color, title });
  }

  /**
   * @returns whether the import succeeded
   */
  async function runImport(
    task: () => Promise<void>,
    fileName: string,
  ): Promise<boolean> {
    isImporting.value = true;
    try {
      await task();
      showToast("success", t("toolbox.import.successMessage", { fileName }));
      return true;
    } catch (error) {
      showToast(
        "error",
        error instanceof Error
          ? error.message
          : t("toolbox.import.errorMessages.generalError"),
      );
      return false;
    } finally {
      isImporting.value = false;
    }
  }

  return { isImporting, runImport, showToast };
}
