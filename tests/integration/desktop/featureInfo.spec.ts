import { expect, test } from "@playwright/test";

import {
  cleanupExternalRequestMocks,
  dismissToasts,
  HYDRATION_TIMEOUT,
  mockCatalogList,
  mockExternalRequests,
  mockFeatureInfo,
  mockFeaturePopup,
  mockLocationSearch,
  mockMapBackground,
  mockThesaurus,
} from "../setup";

test.describe("desktop feature info", () => {
  test.beforeEach(async ({ page }) => {
    await mockExternalRequests(page).mockAll();
    await mockMapBackground(page);
    await mockCatalogList(page);
    await mockLocationSearch(page);
    await mockThesaurus(page);
    await mockFeatureInfo(page);
    await page.goto("/de/map");
    await expect(page.getByTestId("ol-map")).toBeVisible({
      timeout: HYDRATION_TIMEOUT,
    });
    await dismissToasts(page);

    await page.getByTestId("topbar-search-input").fill("pixelkarte");
    const layerResult = page.getByTestId("search-result-entry-layer-0");
    await expect(layerResult).toBeVisible({ timeout: 15_000 });
    await layerResult.click();
  });

  test.afterEach(async ({ page }) => {
    await cleanupExternalRequestMocks(page);
  });

  test("shows the information of the clicked object", async ({ page }) => {
    await page.getByTestId("ol-map").click();

    const popover = page.getByTestId("feature-info-popover");
    await popover
      .getByRole("button", { name: "Bern" })
      .click({ timeout: 15_000 });
    await expect(popover).toContainText("Feature content");
  });

  test("does not render information that contains JavaScript", async ({
    page,
  }) => {
    await mockFeaturePopup(
      page,
      200,
      "<p>Feature content</p><script></script>",
    );
    await page.getByTestId("ol-map").click();

    const popover = page.getByTestId("feature-info-popover");
    await popover
      .getByRole("button", { name: "Bern" })
      .click({ timeout: 15_000 });
    await expect(popover).toContainText(
      "Für dieses Objekt werden Informationen noch nicht unterstützt.",
    );
    await expect(popover).not.toContainText("Feature content");
  });
});
