import type { Locator, Page } from "@playwright/test";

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

const getLayerCount = (page: Page) =>
  page.evaluate(() => window.swissgeoOlMap?.getLayers().getArray().length ?? 0);

const getVectorFeatureCounts = (page: Page) =>
  page.evaluate(() =>
    window.swissgeoOlMap
      ?.getLayers()
      .getArray()
      .map((layer) => {
        const source = (
          layer as unknown as {
            getSource?: () => { getFeatures?: () => unknown[] } | undefined;
          }
        ).getSource?.();
        return source?.getFeatures ? source.getFeatures().length : null;
      }),
  );

// Keyed by the layer id, which useOlJSONLayer sets to the filename, so
// the lookup doesn't depend on where OpenLayers ordered the layer.
const getVectorExtentById = (page: Page, layerId: string) =>
  page.evaluate((id) => {
    const layer = window.swissgeoOlMap
      ?.getLayers()
      .getArray()
      .find((candidate) => candidate.get("id") === id);
    const source = (
      layer as unknown as {
        getSource?: () => { getExtent?: () => number[] } | undefined;
      }
    )?.getSource?.();
    return source?.getExtent ? source.getExtent() : null;
  }, layerId);

const UNREADABLE = "Die Datei ist beschädigt oder kann nicht gelesen werden";

type ImportedFile = Parameters<Locator["setInputFiles"]>[0];

test.describe("file import", () => {
  test.beforeEach(async ({ page }) => {
    // Cold-boot compile of /de/map plus first map paint can exceed the 30s
    // default; give the hydration waits room so they don't rely on a retry.
    test.setTimeout(HYDRATION_TIMEOUT + 30_000);
    await mockExternalRequests(page).mockAll();
    await page.goto("/de/map");
    await expect(page.getByTestId("ol-map")).toBeVisible({
      timeout: HYDRATION_TIMEOUT,
    });
    await page.waitForFunction(() => window.swissgeoOlMap !== undefined, null, {
      timeout: HYDRATION_TIMEOUT,
    });
    await page.getByTestId("sidebar-import-button").click();
  });

  test.afterEach(async ({ page }) => {
    await cleanupExternalRequestMocks(page);
  });

  const importFile = async (page: Page, file: ImportedFile) => {
    const panel = page.getByTestId("import-panel");
    await panel.locator('input[type="file"]').setInputFiles(file);
    await panel.getByTestId("import-submit-button").click();
  };

  const importFixture = async (page: Page, filename: string) => {
    await importFile(page, fixturePath(filename));
    await expect(
      page.getByText(`Datei erfolgreich importiert: ${filename}`).first(),
    ).toBeVisible();
  };

  // All fixtures hold a Point and a LineString.
  const EXPECTED_FEATURES = 2;

  for (const filename of [
    "test-drawing.kml",
    "test-drawing.kmz",
    "test-drawing.gpx",
    "test-drawing.geojson",
    "test-drawing-lv95.geojson",
  ]) {
    test(`imports ${filename} and adds it as a layer on the map`, async ({
      page,
    }) => {
      const before = await getLayerCount(page);

      await importFixture(page, filename);

      await page.waitForFunction(
        (count) =>
          (window.swissgeoOlMap?.getLayers().getArray().length ?? 0) > count,
        before,
        { timeout: 20_000 },
      );

      expect(await getLayerCount(page)).toBe(before + 1);

      // The map unzips a KMZ asynchronously
      await expect
        .poll(() => getVectorFeatureCounts(page))
        .toContain(EXPECTED_FEATURES);
    });
  }

  test("imports a GeoTIFF and adds it as a layer on the map", async ({
    page,
  }) => {
    const before = await getLayerCount(page);

    await importFixture(page, "test-raster.tif");

    await expect.poll(() => getLayerCount(page)).toBe(before + 1);
  });

  // The `crs` property is obsolete per RFC 7946, but a lot of our internal
  // GeoJSON still carries it, so both fixtures must land on the same spot.
  test("honours the crs property of a GeoJSON file", async ({ page }) => {
    const extentOf = async (filename: string) => {
      await importFixture(page, filename);
      await page.waitForFunction(
        (id) =>
          window.swissgeoOlMap
            ?.getLayers()
            .getArray()
            .some((layer) => layer.get("id") === id) ?? false,
        filename,
        { timeout: 20_000 },
      );
      return (await getVectorExtentById(page, filename))!;
    };

    const wgs84Extent = await extentOf("test-drawing.geojson");
    const lv95Extent = await extentOf("test-drawing-lv95.geojson");

    // The LV95 fixture holds the same points rounded to metres, hence the
    // few-metres tolerance.
    lv95Extent.forEach((value, index) => {
      expect(value).toBeCloseTo(wgs84Extent[index]!, -1);
    });
  });

  for (const [name, content, message] of [
    ["broken.kml", "<kml><Document> this is & broken", UNREADABLE],
    ["broken.kmz", "not a zip archive", UNREADABLE],
    ["broken.gpx", "<gpx><trk> this is & broken", UNREADABLE],
    ["broken.tif", "not a TIFF", UNREADABLE],
    ["plain.json", '{"title": "un JSON standard"}', UNREADABLE],
    ["unsupported.txt", "not a spatial file", "Nicht unterstützter Dateityp"],
  ] as const) {
    test(`rejects ${name} with a message`, async ({ page }) => {
      const before = await getLayerCount(page);

      await importFile(page, {
        name,
        mimeType: "application/octet-stream",
        buffer: Buffer.from(content),
      });

      await expect(page.getByText(`${message}: ${name}`).first()).toBeVisible();
      await expect(page.getByText("Datei erfolgreich importiert")).toBeHidden();
      expect(await getLayerCount(page)).toBe(before);
    });
  }

  test.describe("from a link", () => {
    let provider: Awaited<ReturnType<typeof startFileProvider>>;
    test.beforeAll(async () => {
      provider = await startFileProvider(fixturePath(""));
    });
    test.afterAll(() => provider.close());

    const importLink = async (page: Page, url: string) => {
      const panel = page.getByTestId("import-panel");
      await panel.getByRole("tab", { name: "Link" }).click();
      await panel.getByTestId("file-url-input").fill(url);
      await panel.getByTestId("import-submit-button").click();
    };

    test("adds a file from a provider that allows CORS", async ({ page }) => {
      const url = `${provider.origin}/cors/test-drawing.kml`;

      await importLink(page, url);

      await expect(
        page
          .getByText("Datei erfolgreich importiert: test-drawing.kml")
          .first(),
      ).toBeVisible();
      await expect.poll(() => getVectorExtentById(page, url)).not.toBeNull();
    });

    test("explains a provider that does not allow CORS", async ({ page }) => {
      const url = `${provider.origin}/no-cors/test-drawing.kml`;
      const before = await getLayerCount(page);

      await importLink(page, url);

      await expect(
        page
          .getByText(
            `Die Datei konnte nicht von ${new URL(url).host} geladen werden. Der Server ist nicht erreichbar oder erlaubt anderen Websites nicht, seine Dateien zu laden (CORS).`,
          )
          .first(),
      ).toBeVisible();
      expect(await getLayerCount(page)).toBe(before);
    });
  });
});
