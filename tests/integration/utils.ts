import type { Page } from "@playwright/test";
import type { AddressInfo } from "net";

import { readFileSync } from "fs";
import { createServer } from "http";
import { basename, join } from "path";

/**
 * Wait for openlayers to trigger the event moveend event
 *
 * The event is triggered after the map is moved.
 */
export async function waitForMoveEnd(page: Page): Promise<void> {
  return await page.evaluate(() => {
    return new Promise<void>((resolve) => {
      window.swissgeoOlMap?.once("moveend", () => resolve());
    });
  });
}

/**
 * Wait for openlayers to trigger the loadend event
 *
 * The event is triggered when loading of additional map data has completed.
 */
export async function waitForMapLoad(page: Page): Promise<void> {
  return await page.evaluate(() => {
    return new Promise<void>((resolve) => {
      window.swissgeoOlMap?.once("loadend", () => resolve());
    });
  });
}

/**
 * Wait for openlayers to finish the zooming
 */
export async function waitForZoom(page: Page): Promise<void> {
  return waitForMoveEnd(page);
}

/**
 * A file provider on another origin, as the files a link points to. Playwright
 * skips CORS for the responses it mocks, so this is a real server.
 * The files under /cors/ allow CORS, the ones under /no-cors/ do not.
 */
export async function startFileProvider(
  fixturesDir: string,
): Promise<{ origin: string; close: () => Promise<void> }> {
  const server = createServer((request, response) => {
    const [, access, name] = request.url?.split("/") ?? [];
    let body: Buffer;
    try {
      body = readFileSync(join(fixturesDir, basename(name ?? "")));
    } catch {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(
      200,
      access === "cors" ? { "Access-Control-Allow-Origin": "*" } : {},
    );
    response.end(body);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return {
    origin: `http://127.0.0.1:${port}`,
    close: () => new Promise((resolve) => server.close(() => resolve())),
  };
}
