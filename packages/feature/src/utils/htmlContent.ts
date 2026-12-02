import type { FeatureData } from "@/types";

// URLs that run scripts: javascript: and inline HTML or SVG documents.
// Browsers ignore whitespace (tabs, line breaks) inside a URL scheme.
const SCRIPT_URL = /^(javascript:|data:(text\/html|image\/svg\+xml))/i;
const URL_IGNORED_CHARS = /\s/g;

/**
 * Script tags, inline event handlers (onclick=...), script URLs and iframe
 * documents (srcdoc) with any of these. The browser parses the HTML, so encoded
 * or unusual markup is found too. Iframes that load a page do not count: some
 * geoadmin popups embed an api3 page in an iframe (public transport
 * departures, wind roses) and these stay visible.
 */
function containsJavaScript(html: string): boolean {
  const doc = new DOMParser().parseFromString(html, "text/html");
  if (doc.querySelector("script")) {
    return true;
  }
  return Array.from(doc.querySelectorAll("*")).some((element) =>
    Array.from(element.attributes).some(
      ({ name, value }) =>
        name.toLowerCase().startsWith("on") ||
        SCRIPT_URL.test(value.replace(URL_IGNORED_CHARS, "")) ||
        (name.toLowerCase() === "srcdoc" && containsJavaScript(value)),
    ),
  );
}

/**
 * Wraps a feature info HTML response. HTML that contains JavaScript is not
 * rendered, the viewer shows a "not supported" note for it.
 */
export function toHtmlContent(
  html: string,
  trusted: boolean,
  shareable: boolean,
): FeatureData["content"] {
  if (containsJavaScript(html)) {
    return { kind: "unsupported" };
  }
  return { kind: "html", html, trusted, shareable };
}
