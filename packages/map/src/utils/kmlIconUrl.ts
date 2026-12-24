import fallbackIconUrl from "@/assets/kml-fallback-icon.svg";

// blob: are the icons of a KMZ archive, data:image/ the icons of our own drawings
const ALLOWED_ICON_URL = /^(https?:|blob:|data:image\/)/i;

// Shown in place of a refused icon. A dot, as OpenLayers anchors it at its center.
// The library build inlines it as a data:image/ URL, so it needs no request.
export const DEFAULT_KML_ICON_URL = fallbackIconUrl;

export function safeKmlIconUrl(href: string): string {
  return ALLOWED_ICON_URL.test(href) ? href : DEFAULT_KML_ICON_URL;
}
