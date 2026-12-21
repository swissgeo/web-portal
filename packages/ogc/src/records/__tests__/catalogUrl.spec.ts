import { describe, expect, it } from "vitest";

import { buildCatalogItemsUrl, buildRecordUrl } from "../catalogUrl";

describe("buildCatalogItemsUrl", () => {
  it("builds the items URL for a collection", () => {
    expect(
      buildCatalogItemsUrl("https://x/api/oar/rc1", "swissgeo-catalog"),
    ).toBe("https://x/api/oar/rc1/collections/swissgeo-catalog/items");
  });

  it("targets a single record when an id is given", () => {
    expect(
      buildCatalogItemsUrl(
        "https://x/api/oar/rc1",
        "swissgeo-catalog",
        "ch.foo.bar",
      ),
    ).toBe(
      "https://x/api/oar/rc1/collections/swissgeo-catalog/items/ch.foo.bar",
    );
  });

  it("normalizes surrounding slashes on segments", () => {
    expect(
      buildCatalogItemsUrl(
        "https://x/api/oar/rc1/",
        "/swissgeo-catalog/",
        "/id/",
      ),
    ).toBe("https://x/api/oar/rc1/collections/swissgeo-catalog/items/id");
  });
});

describe("buildRecordUrl", () => {
  const record = "https://x/api/oar/rc1/collections/swissgeo-catalog/items/id";

  it("gives a self link and a built URL the same spelling", () => {
    expect(buildRecordUrl(`${record}?f=json`, "de")).toBe(
      buildRecordUrl(record, "de"),
    );
    expect(buildRecordUrl(record, "de")).toBe(`${record}?lang=de`);
  });

  it("replaces the language and keeps the other parameters", () => {
    expect(
      buildRecordUrl(
        "https://x/api/oar/rc1/collections/swissgeo-distributions/items?dataset=dat_a&lang=de",
        "fr",
      ),
    ).toBe(
      "https://x/api/oar/rc1/collections/swissgeo-distributions/items?dataset=dat_a&lang=fr",
    );
  });
});
