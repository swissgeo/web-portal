// blob: are the icons of a KMZ archive, data:image/ the icons of our own drawings
const ALLOWED_ICON_URL = /^(https?:|blob:|data:image\/)/i;

// Shown in place of a refused icon. A dot, as OpenLayers anchors it at its center.
export const DEFAULT_KML_ICON_URL = `data:image/svg+xml;base64,${btoa(
  '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"><circle cx="8" cy="8" r="6" fill="#ff0000" stroke="#ffffff" stroke-width="2"/></svg>',
)}`;

export function safeKmlIconUrl(href: string): string {
  return ALLOWED_ICON_URL.test(href) ? href : DEFAULT_KML_ICON_URL;
}
