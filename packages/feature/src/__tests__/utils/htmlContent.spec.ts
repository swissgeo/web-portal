import { describe, expect, it } from "vitest";

import { toHtmlContent } from "@/utils/htmlContent";

describe("toHtmlContent", () => {
  it.each([
    ["a script tag", "<p>a</p><script>run()</script>"],
    ["an inline event handler", '<img src="a.png" onerror="run()">'],
    ["a javascript: link", '<a href="javascript:run()">a</a>'],
    ["a handler without a space before it", "<svg/onload=run()>"],
    ["an encoded javascript: link", '<a href="jav&#x09;ascript:run()">a</a>'],
    [
      "an iframe document with a script",
      '<iframe srcdoc="&lt;script&gt;run()&lt;/script&gt;"></iframe>',
    ],
    [
      "an inline HTML document",
      '<object data="data:text/html,<script>run()</script>"></object>',
    ],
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
