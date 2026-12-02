import { describe, expect, it } from "vitest";

import { toHtmlContent } from "@/utils/htmlContent";

describe("toHtmlContent", () => {
  it.each([
    ["a script tag", "<p>a</p><script>run()</script>"],
    ["an inline event handler", '<img src="a.png" onerror="run()">'],
    ["a javascript: link", '<a href="javascript:run()">a</a>'],
  ])("marks HTML with %s as unsupported", (_, html) => {
    expect(toHtmlContent(html, true, true)).toEqual({ kind: "unsupported" });
  });

  it("keeps HTML without JavaScript, also with an iframe", () => {
    const html = '<b>Name</b><iframe src="//api3.geo.admin.ch/a"></iframe>';
    expect(toHtmlContent(html, true, false)).toEqual({
      kind: "html",
      html,
      trusted: true,
      shareable: false,
    });
  });
});
