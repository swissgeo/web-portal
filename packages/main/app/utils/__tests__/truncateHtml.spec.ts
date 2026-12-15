import { describe, expect, it } from "vitest";

import { truncateHtml } from "../truncateHtml";

describe("truncateHtml", () => {
  it.each`
    case                                   | html                                     | length | cut
    ${"text"}                              | ${"Hello world"}                         | ${7}   | ${"Hello w…"}
    ${"keeps the tags around the cut"}     | ${"<p>Hello <a href='#'>world</a>!</p>"} | ${8}   | ${"<p>Hello <a href='#'>wo…"}
    ${"counts an entity as one character"} | ${"a &amp; b c"}                         | ${5}   | ${"a &amp; b…"}
    ${"never cuts an entity in two"}       | ${"ab&amp;c"}                            | ${2}   | ${"ab…"}
    ${"drops tags after the last text"}    | ${"abc<ul>\n <li>Item</li></ul>"}        | ${5}   | ${"abc…"}
    ${"removes white space before the …"}  | ${"Hello   world"}                       | ${7}   | ${"Hello…"}
    ${"keeps short HTML as it is"}         | ${"<b>Hi</b>"}                           | ${5}   | ${"<b>Hi</b>"}
  `("$case", ({ html, length, cut }) => {
    expect(truncateHtml(html, length)).toBe(cut);
  });
});
