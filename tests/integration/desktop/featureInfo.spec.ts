import { expect, test } from "@playwright/test";

import {
  cleanupExternalRequestMocks,
  dismissToasts,
  HYDRATION_TIMEOUT,
  IDENTIFY_BASE_URL,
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

  test("shows a pointer over the selected object, and draws it stronger while its row is hovered", async ({
    page,
  }) => {
    // The object lies in the middle of the click box, so it is drawn where the map was clicked
    await page.route(`${IDENTIFY_BASE_URL}/identify?**`, (route) => {
      const [minX, minY, maxX, maxY] = new URL(
        route.request().url(),
      ).searchParams
        .get("geometry")!
        .split(",")
        .map(Number) as [number, number, number, number];
      return route.fulfill({
        status: 200,
        json: {
          results: [
            {
              id: 1,
              geometry: {
                type: "Point",
                coordinates: [(minX + maxX) / 2, (minY + maxY) / 2],
              },
              properties: { label: "Bern" },
            },
          ],
        },
      });
    });
    const map = page.getByTestId("ol-map");
    const box = (await map.boundingBox())!;
    const object = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    await map.click();
    const popover = page.getByTestId("feature-info-popover");
    await expect(popover.getByText("Feature content")).toBeVisible({
      timeout: 15_000,
    });

    const viewport = map.locator(".ol-viewport");
    await page.mouse.move(object.x, object.y);
    await expect(viewport).toHaveCSS("cursor", "pointer");
    await page.mouse.move(object.x - 100, object.y);
    await expect(viewport).toHaveCSS("cursor", "auto");

    const aroundObject = {
      x: object.x - 15,
      y: object.y - 15,
      width: 30,
      height: 30,
    };
    const normalLook = await page.screenshot({ clip: aroundObject });
    await popover.getByText("Bern").hover();
    await expect
      .poll(async () =>
        (await page.screenshot({ clip: aroundObject })).equals(normalLook),
      )
      .toBe(false);
    const row = popover.getByTestId("feature-info-layer-page").locator("> *");
    const trigger = row.locator("[data-slot='trigger']");
    const chevron = (await trigger.locator("> *").first().boundingBox())!;
    const title = (await popover.getByText("Bern").boundingBox())!;
    const header = (await trigger.boundingBox())!;
    const content = (await row.locator("[data-slot='content']").boundingBox())!;
    const middle = header.x + header.width / 2;
    const points = [
      { x: chevron.x + chevron.width / 2, y: chevron.y + chevron.height / 2 },
      { x: title.x + title.width / 2, y: title.y + title.height / 2 },
      // The padding between title and content, where the highlight used to drop
      { x: middle, y: header.y + header.height - 1 },
      { x: middle, y: content.y + 1 },
      { x: middle, y: content.y + content.height / 2 },
    ];
    for (const { x, y } of points) {
      await page.mouse.move(x, y);
      await page.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          ),
      );
      expect(
        (await page.screenshot({ clip: aroundObject })).equals(normalLook),
      ).toBe(false);
    }
    await page.mouse.move(object.x - 100, object.y);
    await expect
      .poll(async () =>
        (await page.screenshot({ clip: aroundObject })).equals(normalLook),
      )
      .toBe(true);
  });

  test("removes the information of a layer together with the layer", async ({
    page,
  }) => {
    await page.getByTestId("ol-map").click();
    const popover = page.getByTestId("feature-info-popover");
    await expect(popover.getByText("Feature content")).toBeVisible({
      timeout: 15_000,
    });

    await page.getByRole("button", { name: "Ebene entfernen" }).click();

    await expect(popover).toBeHidden();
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
