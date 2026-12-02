import type { FeatureData } from "@/types";

// Browsers ignore whitespace (tabs, line breaks) inside a URL scheme
const JAVASCRIPT_URL = /^javascript:/i;
const URL_IGNORED_CHARS = /\s/g;

/**
 * Script tags, inline event handlers (onclick=...) and javascript: URLs. The
 * browser parses the HTML, so encoded or unusual markup is found too. Iframes
 * do not count: some geoadmin popups embed an api3 page in an iframe (public
 * transport departures, wind roses) and these stay visible.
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
        JAVASCRIPT_URL.test(value.replace(URL_IGNORED_CHARS, "")),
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
