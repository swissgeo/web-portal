import type { LayerType } from "@swissgeo/layers";

import { useLayerStore } from "@swissgeo/layers";
import log from "@swissgeo/log";
import { KMZ_MAX_DECOMPRESSED_SIZE_MB, MAX_KMZ_ENTRIES } from "@swissgeo/map";
import { findFileContentProblem } from "~/utils/fileContent";
import {
  getLayerTypeForExtension,
  getUrlExtension,
  getUrlFileName,
  SUPPORTED_FILE_EXTENSIONS,
} from "~/utils/urlDetection";
import { useI18n } from "vue-i18n";

/**
 * Composable for importing local files and remote file URLs as layers
 */
export function useFileImport() {
  const layerStore = useLayerStore();
  const { t } = useI18n();

  function addLayer(
    layerType: LayerType,
    humanId: string,
    displayName: string,
    abstract: string,
    data?: string | Uint8Array | File,
    sourceUrl?: string,
  ) {
    layerStore.addLayer({
      uuid: crypto.randomUUID(),
      humanId,
      type: layerType,
      isLoading: false,
      info: { displayName, abstract },
      data,
      sourceUrl,
    });
  }

  /**
   * Fail here rather than let the map renderer silently drop data it cannot read
   */
  async function assertReadable(
    layerType: LayerType,
    data: string | Uint8Array | File,
    fileName: string,
  ) {
    const problem = await findFileContentProblem(layerType, data);
    if (problem === "tooLarge") {
      throw new Error(
        t("toolbox.import.errorMessages.fileTooLarge", {
          fileName,
          maxSize: KMZ_MAX_DECOMPRESSED_SIZE_MB,
        }),
      );
    }
    if (problem === "tooManyFiles") {
      throw new Error(
        t("toolbox.import.errorMessages.tooManyFiles", {
          fileName,
          max: MAX_KMZ_ENTRIES,
        }),
      );
    }
    if (problem === "invalid") {
      throw new Error(
        t("toolbox.import.errorMessages.invalidFile", { fileName }),
      );
    }
  }

  /**
   * The browser loads the file itself, so the provider must allow it (CORS).
   * A refused or unreachable server rejects the same way, without any detail.
   */
  async function fetchFromProvider(url: string, init?: RequestInit) {
    try {
      return await fetch(url, init);
    } catch {
      throw new Error(
        t("toolbox.import.errorMessages.urlNotReachable", {
          host: new URL(url).host,
        }),
      );
    }
  }

  function createFetchFailedError(status: number) {
    return new Error(t("toolbox.import.errorMessages.fetchFailed", { status }));
  }

  /**
   * Import a local file and add it to the layer store
   */
  async function importFile(file: File): Promise<void> {
    log.debug(`Importing file: ${file.name}`);

    const filename = file.name.toLowerCase();
    let layerType: LayerType;
    let fileData: string | Uint8Array | File;

    // Determine layer type based on file extension
    if (filename.endsWith(".kmz")) {
      layerType = "kmz";
      // Store raw file data for KMZ
      const arrayBuffer = await file.arrayBuffer();
      fileData = new Uint8Array(arrayBuffer);
    } else if (filename.endsWith(".kml")) {
      layerType = "kml";
      fileData = await file.text();
    } else if (filename.endsWith(".gpx")) {
      layerType = "gpx";
      fileData = await file.text();
    } else if (filename.endsWith(".geojson") || filename.endsWith(".json")) {
      layerType = "geojson";
      fileData = await file.text();
    } else if (filename.endsWith(".tif") || filename.endsWith(".tiff")) {
      layerType = "cog";
      fileData = file;
    } else {
      throw new Error(
        t("toolbox.import.errorMessages.unsupportedFileType", {
          fileName: file.name,
        }),
      );
    }

    await assertReadable(layerType, fileData, file.name);

    addLayer(
      layerType,
      file.name,
      file.name,
      `Imported from local file: ${file.name}`,
      fileData,
    );
    log.info(`Successfully imported file: ${file.name}`);
  }

  /**
   * Import a file from a URL and add it to the layer store.
   * Detects file type from URL extension (.gpx, .kml, .kmz, .geojson, .json, .tif, .tiff).
   * For COG (.tif/.tiff), the URL is stored as sourceUrl for OpenLayers to stream.
   * For other types, the file content is fetched and stored.
   */
  async function importFileUrl(url: string): Promise<void> {
    const ext = getUrlExtension(url);
    if (!ext) {
      throw new Error(
        t("toolbox.import.errorMessages.unsupportedUrlType", {
          types: SUPPORTED_FILE_EXTENSIONS.join(", "),
        }),
      );
    }

    const layerType = getLayerTypeForExtension(ext);
    const displayName = getUrlFileName(url);

    log.debug(`Importing file from URL: ${url} (type: ${layerType})`);

    // For COG, store the URL as sourceUrl — OpenLayers streams tiles on demand
    if (layerType === "cog") {
      // The map would only tell that the file cannot be opened
      const response = await fetchFromProvider(url, { method: "HEAD" });
      try {
        await assertReadable(layerType, url, displayName);
      } catch (error) {
        // Some servers refuse HEAD but serve the file, so its status only
        // explains a failure
        throw response.ok ? error : createFetchFailedError(response.status);
      }
      addLayer(
        layerType,
        url,
        displayName,
        `Imported from URL: ${url}`,
        undefined,
        url,
      );
      log.info(`Successfully imported COG from URL: ${url}`);
      return;
    }

    // For all other types, fetch the content
    const response = await fetchFromProvider(url);
    if (!response.ok) {
      throw createFetchFailedError(response.status);
    }

    let fileData: string | Uint8Array;

    if (ext === "kmz") {
      const arrayBuffer = await response.arrayBuffer();
      fileData = new Uint8Array(arrayBuffer);
    } else {
      fileData = await response.text();
    }

    await assertReadable(layerType, fileData, displayName);

    addLayer(
      layerType,
      url,
      displayName,
      `Imported from URL: ${url}`,
      fileData,
    );
    log.info(`Successfully imported ${layerType} from URL: ${url}`);
  }

  return {
    importFile,
    importFileUrl,
  };
}
