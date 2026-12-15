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

    // A single object opens at once
    const popover = page.getByTestId("feature-info-popover");
    await expect(popover.getByText("Feature content")).toBeVisible({
      timeout: 15_000,
    });
  });

  test("does not break the labels of the information mid-word", async ({
    page,
  }) => {
    const longText = "Die Schlucht kann kurzfristig gesperrt werden. ".repeat(
      5,
    );
    await mockFeaturePopup(
      page,
      200,
      `<div class="htmlpopup-container"><table>
        <tr><td class="cell-left">Titel</td><td>Schlucht</td></tr>
        <tr><td class="cell-left">Informationen</td><td>${longText}</td></tr>
        <tr><td class="cell-left">Datenquelle</td><td>Kanton</td></tr>
      </table></div>`,
    );
    await page.getByTestId("ol-map").click();

    const popover = page.getByTestId("feature-info-popover");
    const label = popover.getByText("Datenquelle", { exact: true });
    await expect(label).toBeVisible({ timeout: 15_000 });
    // A label on one line makes its row as high as the row with short texts
    const oneLine = popover.getByText("Titel", { exact: true });
    expect((await label.boundingBox())!.height).toBe(
      (await oneLine.boundingBox())!.height,
    );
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
    await expect(
      popover.getByText(
        "Für dieses Objekt werden Informationen noch nicht unterstützt.",
      ),
    ).toBeVisible({ timeout: 15_000 });
    await expect(popover).not.toContainText("Feature content");
  });
});
