import type { LayerType } from "@swissgeo/layers";

import {
  canReadGeoTIFF,
  KMZ_MAX_DECOMPRESSED_SIZE_MB,
  MAX_KMZ_ENTRIES,
} from "@swissgeo/map";
import { parseGeoJson } from "~/utils/geoJson";
import { strFromU8, unzip } from "fflate";

export type FileContentProblem = "invalid" | "tooLarge" | "tooManyFiles";

/** OpenLayers returns no or only some features for broken XML, without an error */
function isXmlWithRoot(text: string, rootName: string): boolean {
  const doc = new DOMParser().parseFromString(text, "application/xml");
  return (
    doc.getElementsByTagName("parsererror").length === 0 &&
    doc.documentElement?.localName === rootName
  );
}

async function findKmzProblem(
  data: Uint8Array,
): Promise<FileContentProblem | undefined> {
  let decompressedSize = 0;
  let entryCount = 0;
  const entries = await new Promise<Record<string, Uint8Array> | undefined>(
    (resolve) => {
      unzip(
        data,
        {
          // An uncompressed entry is copied whatever size it declares, hence its stored size
          filter: ({ name, size, originalSize }) => {
            decompressedSize += Math.max(size, originalSize);
            entryCount += 1;
            return (
              name.toLowerCase().endsWith(".kml") &&
              decompressedSize <= KMZ_MAX_DECOMPRESSED_SIZE_MB * 1024 * 1024 &&
              entryCount <= MAX_KMZ_ENTRIES
            );
          },
        },
        (error, unzipped) => resolve(error ? undefined : unzipped),
      );
    },
  );

  if (decompressedSize > KMZ_MAX_DECOMPRESSED_SIZE_MB * 1024 * 1024) {
    return "tooLarge";
  }
  if (entryCount > MAX_KMZ_ENTRIES) {
    return "tooManyFiles";
  }
  // The map renders the last KML of the archive
  const kml = Object.values(entries ?? {}).at(-1);
  return kml && isXmlWithRoot(strFromU8(kml), "kml") ? undefined : "invalid";
}

/**
 * Tells why the map could not render the content of a file, or returns
 * `undefined` when it can. The data of a COG is the file, or its URL because the
 * map streams it.
 */
export async function findFileContentProblem(
  layerType: LayerType,
  data: string | Uint8Array | File,
): Promise<FileContentProblem | undefined> {
  if (layerType === "cog") {
    if (data instanceof File) {
      return (await canReadGeoTIFF({ blob: data })) ? undefined : "invalid";
    }
    if (typeof data === "string") {
      return (await canReadGeoTIFF({ url: data })) ? undefined : "invalid";
    }
    return "invalid";
  }
  if (layerType === "kmz") {
    return data instanceof Uint8Array ? findKmzProblem(data) : "invalid";
  }
  if (typeof data !== "string") {
    return "invalid";
  }
  switch (layerType) {
    case "kml":
    case "gpx":
      return isXmlWithRoot(data, layerType) ? undefined : "invalid";
    case "geojson":
      return parseGeoJson(data) ? undefined : "invalid";
  }
  return undefined;
}
