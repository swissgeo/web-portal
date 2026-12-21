// blob: are the icons of a KMZ archive, data:image/ the icons of our own drawings
const ALLOWED_ICON_URL = /^(https?:|blob:|data:image\/)/i;

// The icon the OpenLayers KML reader shows when a style has no icon
export const DEFAULT_KML_ICON_URL =
  "https://maps.google.com/mapfiles/kml/pushpin/ylw-pushpin.png";

export function safeKmlIconUrl(href: string): string {
  return ALLOWED_ICON_URL.test(href) ? href : DEFAULT_KML_ICON_URL;
}
