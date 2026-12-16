import GeoTIFFSource from "ol/source/GeoTIFF";

/**
 * Tells whether the map can open a GeoTIFF. Reads only its headers, not the
 * pixels, so it stays fast for large files.
 */
export async function canReadGeoTIFF(
  source: { blob: Blob } | { url: string },
): Promise<boolean> {
  const geoTIFFSource = new GeoTIFFSource({ sources: [source] });
  // The promise of getView() never settles when the file cannot be opened
  const state = await new Promise((resolve) => {
    geoTIFFSource.on("change", () => {
      if (geoTIFFSource.getState() !== "loading") {
        resolve(geoTIFFSource.getState());
      }
    });
  });
  geoTIFFSource.dispose();
  return state === "ready";
}
