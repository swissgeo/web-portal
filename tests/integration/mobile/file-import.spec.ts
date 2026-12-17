import { expect, test } from "@playwright/test";

import {
  cleanupExternalRequestMocks,
  HYDRATION_TIMEOUT,
  mockExternalRequests,
} from "../setup";

test.describe("file import", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(HYDRATION_TIMEOUT + 30_000);
    await mockExternalRequests(page).mockAll();
    await page.goto("/de/map");
    await page.waitForFunction(() => window.swissgeoOlMap !== undefined, null, {
      timeout: HYDRATION_TIMEOUT,
    });
  });

  test.afterEach(async ({ page }) => {
    await cleanupExternalRequestMocks(page);
  });

  // The mobile design of the import is not ready yet
  for (const drawer of ["map", "tools"]) {
    test(`does not offer the import in the ${drawer} drawer`, async ({
      page,
    }) => {
      await page.getByTestId(`footer-nav-${drawer}`).tap();

      await expect(page.getByRole("dialog")).toBeVisible();
      await expect(page.getByTestId("sidebar-import-button")).toBeHidden();
    });
  }
});
