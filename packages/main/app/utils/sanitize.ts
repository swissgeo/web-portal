import type { Config } from "dompurify";

import log from "@swissgeo/log";
import DOMPurify from "dompurify";

const BLOCKED_EXTENSIONS = [
  "exe",
  "bat",
  "cmd",
  "sh",
  "msi",
  "scr",
  "vbs",
  "dll",
];

const SANITIZE_CONFIG: Config = {
  ALLOWED_URI_REGEXP: /^(https?|mailto|tel|sms):/i,
  // A style tag in the content changes the styles of the whole page
  FORBID_TAGS: ["style"],
  // An inline style can cover the whole page (e.g. position: fixed)
  FORBID_ATTR: ["style"],
};

// Our own CSS (Tailwind) has classes such as "fixed inset-0", so only the classes
// the popups are styled with are kept
const ALLOWED_CLASSES = new Set([
  "htmlpopup-container",
  "htmlpopup-header",
  "htmlpopup-content",
  "t_list",
  "cell-left",
]);

let blockedContentMessage = "";

DOMPurify.addHook?.("afterSanitizeAttributes", (node) => {
  if (!(node instanceof Element) || !node.hasAttribute("class")) {
    return;
  }
  const classes = [...node.classList].filter((name) =>
    ALLOWED_CLASSES.has(name),
  );
  if (classes.length > 0) {
    node.setAttribute("class", classes.join(" "));
  } else {
    node.removeAttribute("class");
  }
});

// We register this hook once, and it will apply to each call in this file.
// On the server DOMPurify has no DOM and no addHook, so loading this file there must not fail.
DOMPurify.addHook?.("afterSanitizeAttributes", (node) => {
  if (!(node instanceof Element) || node.tagName !== "A") {
    return;
  }
  node.setAttribute("target", "_blank");
  node.setAttribute("rel", "noopener noreferrer");
  if (!node.hasAttribute("href")) {
    return;
  }
  try {
    const url = new URL(node.getAttribute("href") ?? "");
    const extension = (url.pathname.split(".").pop() ?? "").toLowerCase();
    if (BLOCKED_EXTENSIONS.includes(extension)) {
      node.outerHTML = blockedContentMessage;
    }
  } catch (error) {
    // Fail-closed: malformed URI will land here
    log.error(
      "Error while handling node for sanitizing HTML",
      error instanceof Error ? error.message : String(error),
    );
    node.outerHTML = blockedContentMessage;
  }
});

/** This is called when we retrieve an html popup from a non-trusted source (external WMS for example, or the description key in a public kml) */
export function sanitizeHtml(html: string, message: string): string {
  if (!DOMPurify.isSupported) {
    throw new Error(
      "sanitizeHtml needs a browser DOM, do not call it during SSR",
    );
  }
  blockedContentMessage = message;
  return DOMPurify.sanitize(html, SANITIZE_CONFIG);
}
