import type { FileLayerType } from "@swissgeo/layers";

type FileExtension =
  | "gpx"
  | "kml"
  | "kmz"
  | "geojson"
  | "json"
  | "tif"
  | "tiff";

const FILE_EXTENSIONS: Record<FileExtension, FileLayerType> = {
  gpx: "gpx",
  kml: "kml",
  kmz: "kmz",
  geojson: "geojson",
  json: "geojson",
  tif: "cog",
  tiff: "cog",
};

const FORMAT_NAMES: Record<FileLayerType, string> = {
  gpx: "GPX",
  kml: "KML",
  kmz: "KMZ",
  geojson: "GeoJSON",
  cog: "COG",
};

/**
 * Extensions of the files that can be imported, from the computer or a URL.
 */
export const SUPPORTED_FILE_EXTENSIONS = Object.keys(
  FILE_EXTENSIONS,
) as FileExtension[];

/**
 * The formats of SUPPORTED_FILE_EXTENSIONS, by the names users know them.
 */
export const SUPPORTED_FILE_FORMATS = [
  ...new Set(Object.values(FILE_EXTENSIONS)),
].map((layerType) => FORMAT_NAMES[layerType]);

/**
 * Extract file extension from a URL path. Returns null if not recognized.
 */
export function getUrlExtension(url: string): FileExtension | null {
  try {
    const pathname = new URL(url).pathname.toLowerCase();
    const ext = pathname.split(".").pop();
    if (ext && ext in FILE_EXTENSIONS) {
      return ext as FileExtension;
    }
  } catch {
    // Invalid URL
  }
  return null;
}

/**
 * The name of the file a URL points to, without its query, or the URL itself.
 */
export function getUrlFileName(url: string): string {
  try {
    const name = new URL(url).pathname.split("/").pop();
    if (name) {
      return decodeURIComponent(name);
    }
  } catch {
    // Invalid URL
  }
  return url;
}

/**
 * Get the LayerType for a given URL extension.
 */
export function getLayerTypeForExtension(ext: FileExtension): FileLayerType {
  return FILE_EXTENSIONS[ext];
}
