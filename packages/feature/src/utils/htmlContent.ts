import type { FeatureData } from "@/types";

// Script tags, inline event handlers (onclick=...) and javascript: links.
// Iframes are not in this list: some geoadmin popups embed an api3 page in an
// iframe (public transport departures, wind roses) and these stay visible.
const JAVASCRIPT_PATTERN = /<script\b|\son[a-z]+\s*=|javascript:/i;

/**
 * Wraps a feature info HTML response. HTML that contains JavaScript is not
 * rendered, the viewer shows a "not supported" note for it.
 */
export function toHtmlContent(
  html: string,
  trusted: boolean,
  shareable: boolean,
): FeatureData["content"] {
  if (JAVASCRIPT_PATTERN.test(html)) {
    return { kind: "unsupported" };
  }
  return { kind: "html", html, trusted, shareable };
}
