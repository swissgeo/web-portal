import { expect, test } from "@playwright/test";
import { fileURLToPath } from "url";

import {
  cleanupExternalRequestMocks,
  HYDRATION_TIMEOUT,
  mockExternalRequests,
} from "../setup";
import { startFileProvider } from "../utils";

const fixturePath = (filename: string) =>
  fileURLToPath(new URL(`../../fixtures/${filename}`, import.meta.url));

test.describe("file import", () => {
  let provider: Awaited<ReturnType<typeof startFileProvider>>;
  test.beforeAll(async () => {
    provider = await startFileProvider(fixturePath(""));
  });
  test.afterAll(() => provider.close());

  test.beforeEach(async ({ page }) => {
    test.setTimeout(HYDRATION_TIMEOUT + 30_000);
    await mockExternalRequests(page).mockAll();
    await page.goto("/de/map");
    await expect(page.getByTestId("ol-map")).toBeVisible({
      timeout: HYDRATION_TIMEOUT,
    });
    await page.waitForFunction(() => window.swissgeoOlMap !== undefined, null, {
      timeout: HYDRATION_TIMEOUT,
    });
    // On a cold start the dev server can reload the page once it has bundled the
    // dependencies, even after the map is up. The drawer then goes mid-tap.
    await expect(async () => {
      // The button toggles the panel, so a slow first try must not close it
      if (await page.getByTestId("import-panel").isVisible()) {
        return;
      }
      if (!(await page.getByTestId("toolbox-import-button").isVisible())) {
        await page.getByTestId("footer-nav-tools").tap({ timeout: 5_000 });
      }
      await page.getByTestId("toolbox-import-button").tap({ timeout: 5_000 });
      await expect(page.getByTestId("import-panel")).toBeVisible({
        timeout: 2_000,
      });
    }).toPass({ timeout: HYDRATION_TIMEOUT });
  });

  test.afterEach(async ({ page }) => {
    await cleanupExternalRequestMocks(page);
  });

  test("imports a file from the tools drawer", async ({ page }) => {
    const panel = page.getByTestId("import-panel");
    await expect(panel).toBeVisible();
    // The desktop import stays in the sidebar
    await expect(page.getByTestId("sidebar-import-button")).toBeHidden();

    await panel
      .locator('input[type="file"]')
      .setInputFiles(fixturePath("test-drawing.kml"));
    await expect(panel.getByTestId("import-selected-file")).toHaveText(
      "test-drawing.kml",
    );
    // The buttons are pinned below the drawer content
    await page.getByTestId("import-submit-button").tap();

    await expect(
      page.getByText("Datei erfolgreich importiert: test-drawing.kml").first(),
    ).toBeVisible();
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            window.swissgeoOlMap
              ?.getLayers()
              .getArray()
              .some((layer) => layer.get("id") === "test-drawing.kml") ?? false,
        ),
      )
      .toBe(true);
  });

  test("rejects a broken file", async ({ page }) => {
    const panel = page.getByTestId("import-panel");
    await panel.locator('input[type="file"]').setInputFiles({
      name: "broken.kml",
      mimeType: "application/vnd.google-earth.kml+xml",
      buffer: Buffer.from("<kml><Document>"),
    });
    await page.getByTestId("import-submit-button").tap();

    await expect(
      page
        .getByText(
          "Die Datei ist beschädigt oder kann nicht gelesen werden: broken.kml",
        )
        .first(),
    ).toBeVisible();
  });

  test("imports a file from a link", async ({ page }) => {
    const url = `${provider.origin}/cors/test-drawing.gpx`;
    const panel = page.getByTestId("import-panel");
    await panel.getByRole("tab", { name: "Link" }).tap();
    await panel.getByTestId("file-url-input").fill(url);
    await page.getByTestId("import-submit-button").tap();

    await expect(
      page.getByText("Datei erfolgreich importiert: test-drawing.gpx").first(),
    ).toBeVisible();
    await expect
      .poll(() =>
        page.evaluate(
          (id) =>
            window.swissgeoOlMap
              ?.getLayers()
              .getArray()
              .some((layer) => layer.get("id") === id) ?? false,
          url,
        ),
      )
      .toBe(true);
  });

  test("explains a link the browser may not load", async ({ page }) => {
    const url = `${provider.origin}/no-cors/test-drawing.gpx`;
    const panel = page.getByTestId("import-panel");
    await panel.getByRole("tab", { name: "Link" }).tap();
    await panel.getByTestId("file-url-input").fill(url);
    await page.getByTestId("import-submit-button").tap();

    await expect(
      page
        .getByText(
          `Die Datei konnte nicht von ${new URL(url).host} geladen werden.`,
          { exact: false },
        )
        .first(),
    ).toBeVisible();
  });

  test("tells on a tap why a source is not available yet", async ({ page }) => {
    const panel = page.getByTestId("import-panel");
    await panel.getByRole("tab", { name: "Zeichnung" }).tap();

    const message = page
      .locator("p")
      .filter({ hasText: "Dieses Werkzeug ist noch nicht verfügbar." });
    await expect(message).toBeVisible();
    // Not inside the tab button, which would dim it
    await expect(page.locator("button").filter({ has: message })).toHaveCount(
      0,
    );
    await expect(
      panel.getByRole("tab", { name: "Dateiupload" }),
    ).toHaveAttribute("aria-selected", "true");
    await expect(panel).toBeVisible();
  });

  test("goes back to the tools drawer", async ({ page }) => {
    await page.getByTestId("import-back-button").tap();

    await expect(page.getByTestId("import-panel")).toBeHidden();
    await expect(page.getByTestId("toolbox-import-button")).toBeVisible();
  });

  test("closes from the cancel button", async ({ page }) => {
    await page.getByTestId("import-cancel-button").tap();

    await expect(page.getByTestId("import-panel")).toBeHidden();
    await expect(page.getByTestId("toolbox-import-button")).toBeHidden();
  });
});
