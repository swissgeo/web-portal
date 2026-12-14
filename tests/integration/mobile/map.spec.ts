import { expect, test } from "@playwright/test";

import {
  cleanupExternalRequestMocks,
  dismissToasts,
  HYDRATION_TIMEOUT,
  mockCatalogList,
  mockExternalRequests,
  mockLocationSearch,
  mockMapBackground,
  mockThesaurus,
} from "../setup";

test.describe("mobile map flows", () => {
  test.beforeEach(async ({ page }) => {
    await mockExternalRequests(page).mockAll();
    await mockMapBackground(page);
    await mockCatalogList(page);
    await mockLocationSearch(page);
    await mockThesaurus(page);
    await page.goto("/de/map");
    await expect(page.getByTestId("ol-map")).toBeVisible({
      timeout: HYDRATION_TIMEOUT,
    });
    await dismissToasts(page);
  });

  test.afterEach(async ({ page }) => {
    await cleanupExternalRequestMocks(page);
  });

  test("searches for a layer", async ({ page }) => {
    await page.getByTestId("mobile-search-button").tap();

    const input = page.getByTestId("mobile-search-input");
    await expect(input).toBeVisible();
    await expect(input).toBeFocused();

    await page.keyboard.type("pixelkarte");

    await expect(page.getByTestId("search-results")).toBeVisible({
      timeout: 15_000,
    });
    const layerResult = page.getByTestId("search-result-entry-layer-0");
    await expect(layerResult).toBeVisible();
    await expect(layerResult).toHaveText(/\S/);

    await page.keyboard.press("Escape");
    await expect(input).toBeHidden();
  });

  test("adds a layer and opens the map panel", async ({ page }) => {
    await page.getByTestId("mobile-search-button").tap();
    await page.keyboard.type("pixelkarte");

    const layerResult = page.getByTestId("search-result-entry-layer-0");
    await expect(layerResult).toBeVisible({ timeout: 15_000 });
    await dismissToasts(page);
    await layerResult.tap();
    await expect(page.getByTestId("mobile-search-input")).toBeHidden();

    await page.getByTestId("footer-nav-map").tap();

    const layerCart = page.getByTestId("layer-cart");
    await expect(layerCart).toBeVisible({ timeout: 15_000 });
    await expect(layerCart).toHaveText(/\S/);

    await page.getByTestId("footer-nav-map").tap();
    await expect(layerCart).toBeHidden();
  });

  test("keeps the background selector in place while its list opens", async ({
    page,
  }) => {
    await page.getByTestId("footer-nav-map").tap();
    const toggle = page
      .getByTestId("panel-footer")
      .getByTestId("background-selector-toggle");
    await expect(toggle).toBeVisible();

    // Record the top of the toggle on every frame until 1s after the list
    // shows, while the drawer moves to its new height
    const sampling = toggle.evaluate(
      (element) =>
        new Promise<number[]>((resolve) => {
          const tops: number[] = [];
          let listShownAt: number | undefined;
          const sample = () => {
            tops.push(element.getBoundingClientRect().top);
            if (
              listShownAt === undefined &&
              document
                .querySelector("[data-testid='background-selector-list']")
                ?.checkVisibility()
            ) {
              listShownAt = performance.now();
            }
            if (
              listShownAt !== undefined &&
              performance.now() - listShownAt > 1000
            ) {
              resolve(tops);
            } else {
              requestAnimationFrame(sample);
            }
          };
          sample();
        }),
    );
    await toggle.tap();
    // The selector is outside the drawer, using it must not close the drawer
    await expect(toggle).toBeVisible();

    const tops = await sampling;
    expect(tops.length).toBeGreaterThan(1);
    expect(Math.max(...tops) - Math.min(...tops)).toBeLessThan(1);
  });

  test("keeps the map info panel in place above the toolbar", async ({
    page,
  }) => {
    await page.getByTestId("footer-map-info").tap();
    const panel = page.getByRole("dialog", { name: "Karteninfo" });
    await expect(panel).toBeVisible();

    const toolbar = page.getByTestId("footer-mobile-nav");
    // The panel slides in, so wait until it rests on top of the toolbar
    await expect
      .poll(async () => {
        const panelBox = await panel.boundingBox();
        const toolbarBox = await toolbar.boundingBox();
        if (!panelBox || !toolbarBox) {
          return null;
        }
        return Math.round(panelBox.y + panelBox.height - toolbarBox.y);
      })
      .toBe(0);
    const before = await panel.boundingBox();

    // A touch drag down on the panel must not move it over the toolbar
    const x = before!.x + before!.width / 2;
    const y = before!.y + 50;
    const pointer = (dy: number, buttons = 1) => ({
      pointerId: 1,
      pointerType: "touch",
      isPrimary: true,
      button: 0,
      buttons,
      clientX: x,
      clientY: y + dy,
    });
    await panel.dispatchEvent("pointerdown", pointer(0));
    for (let dy = 10; dy <= 100; dy += 10) {
      await panel.dispatchEvent("pointermove", pointer(dy));
    }
    const during = await panel.boundingBox();
    await panel.dispatchEvent("pointerup", pointer(100, 0));

    expect(during!.y).toBeCloseTo(before!.y, 0);
    await expect(panel).toBeVisible();
    expect((await panel.boundingBox())!.y).toBeCloseTo(before!.y, 0);
  });

  test("opens and closes the dataset detail view", async ({ page }) => {
    await page.getByTestId("footer-nav-catalog").tap();

    await expect(page.getByTestId("catalog-table")).toBeVisible({
      timeout: 15_000,
    });
    const infoButton = page.getByTestId("catalog-layer-info").first();
    await expect(infoButton).toBeVisible();
    await dismissToasts(page);

    await infoButton.tap();

    await expect(page).toHaveURL(/\/de\/dataset\/dat_pixelkarte-farbe/);

    const panel = page.getByTestId("dataset-panel");
    await expect(panel).toBeVisible();

    const title = page.getByTestId("dataset-title");
    await expect(title).toBeVisible();
    await expect(title).toHaveText(/\S/, { timeout: 15_000 });

    await page.getByTestId("dataset-close").tap();

    await expect(panel).toBeHidden();
    await expect(page).toHaveURL(/\/de\/map$/);
  });
});
