import { describe, expect, it } from "vitest";

import { isImportSource } from "../useImportSources";

describe("isImportSource", () => {
  it("accepts the import sources", () => {
    expect(["file", "link", "drawing"].every(isImportSource)).toBe(true);
  });

  it("rejects other values", () => {
    expect(isImportSource("service")).toBe(false);
    expect(isImportSource("toString")).toBe(false);
    expect(isImportSource(0)).toBe(false);
  });
});
