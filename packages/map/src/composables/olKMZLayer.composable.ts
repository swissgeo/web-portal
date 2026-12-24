import type { UnzipFileInfo } from "fflate";
import type { Map } from "ol";
import type { FeatureLike } from "ol/Feature";
import type Feature from "ol/Feature";
import type { Ref } from "vue";

import log, { LogPreDefinedColor } from "@swissgeo/log";
import {
  createDrawingFeatureStyleFunction,
  createTextFeatureStyle,
  EPSG_4326_WGS84,
  isDrawingFeature,
  parseBoolean,
  toError,
} from "@swissgeo/shared";
import { unzip } from "fflate";
import KML from "ol/format/KML";
import VectorLayer from "ol/layer/Vector";
import { register } from "ol/proj/proj4";
import VectorSource from "ol/source/Vector";
import proj4 from "proj4";
import { computed, shallowRef, watch } from "vue";

import type { KMZLayer } from "@/types";

import useAddLayerToMap from "@/composables/useAddLayerToMap.composable";
import usePositionStore from "@/stores/position";
import { safeKmlIconUrl } from "@/utils/kmlIconUrl";

export const KMZ_MAX_DECOMPRESSED_SIZE_MB = 250;

export const MAX_KMZ_ENTRIES = 1000;

export default function useOlKMZLayer(
  layer: Ref<KMZLayer>,
  olMap: Ref<Map | undefined> | undefined,
  onError: (error: Error) => void,
  maxDecompressedSizeMB: number = KMZ_MAX_DECOMPRESSED_SIZE_MB,
) {
  const maxDecompressedSize = maxDecompressedSizeMB * 1024 * 1024;
  const layerId = computed(() => layer.value.layerId);
  const zIndex = computed(() => layer.value.zIndex);
  const isVisible = computed(() => layer.value.isVisible);
  const opacity = computed(() => layer.value.opacity);
  const kmzDataBuffer = computed(() => layer.value.data);

  const olLayer = shallowRef<VectorLayer>();

  watch(
    () => kmzDataBuffer.value,
    () => {
      olLayer.value = new VectorLayer({
        properties: {
          id: layerId.value,
          uuid: layer.value.uuid,
        },
        opacity: opacity.value,
      });

      void initialize();
    },
    { immediate: true },
  );

  async function unzipKMZ(): Promise<Record<string, Uint8Array>> {
    let entryCount = 0;
    let totalSize = 0;
    // The sizes are read from the archive headers, before anything is unzipped.
    // An uncompressed entry is copied whatever size it declares, hence its stored size.
    const filter = (file: UnzipFileInfo): boolean => {
      entryCount += 1;
      totalSize += Math.max(file.size, file.originalSize);
      return entryCount <= MAX_KMZ_ENTRIES && totalSize <= maxDecompressedSize;
    };
    return await new Promise<Record<string, Uint8Array>>((resolve, reject) => {
      unzip(
        kmzDataBuffer.value,
        { filter },
        (err: Error | null, data: Record<string, Uint8Array>) => {
          if (err) {
            reject(new Error(err.message));
          } else if (entryCount > MAX_KMZ_ENTRIES) {
            reject(
              new Error(
                `KMZ archive has too many files: ${entryCount} (max ${MAX_KMZ_ENTRIES})`,
              ),
            );
          } else if (totalSize > maxDecompressedSize) {
            reject(
              new Error(
                `KMZ archive too large after decompression: ${(totalSize / 1024 / 1024).toFixed(1)}MB (max ${maxDecompressedSizeMB}MB)`,
              ),
            );
          } else {
            resolve(data);
          }
        },
      );
    });
  }

  function extractKMLAndIcons(unzipped: Record<string, Uint8Array>): {
    kmlContent: string;
    iconFiles: Record<string, Blob>;
  } {
    const decoder = new TextDecoder("utf-8");
    let kmlContent = "";
    const iconFiles: Record<string, Blob> = {};

    for (const [filename, content] of Object.entries(unzipped)) {
      if (filename.toLowerCase().endsWith(".kml")) {
        kmlContent = decoder.decode(content);
      } else if (filename.endsWith(".png")) {
        const blob = new Blob([content as BlobPart], {
          type: "image/png",
        });
        iconFiles[filename] = blob;
      } else if (filename.endsWith(".svg")) {
        const blob = new Blob([content as BlobPart], {
          type: "image/svg+xml",
        });
        iconFiles[filename] = blob;
      }
    }

    if (!kmlContent) {
      throw new Error("No KML file found in KMZ archive");
    }

    return { kmlContent, iconFiles };
  }

  function replaceIconReferences(
    kmlContent: string,
    iconFiles: Record<string, Blob>,
  ): string {
    let modifiedKML = kmlContent;
    for (const [filename, blob] of Object.entries(iconFiles)) {
      const blobUrl = URL.createObjectURL(blob);
      modifiedKML = modifiedKML.split(filename).join(blobUrl);
    }
    return modifiedKML;
  }

  function parseKMLFeatures(
    kmlContent: string,
    projection: string,
  ): FeatureLike[] {
    const format = new KML({
      extractStyles: true,
      iconUrlFunction: safeKmlIconUrl,
    });
    register(proj4);

    return format.readFeatures(kmlContent, {
      featureProjection: projection,
      dataProjection: EPSG_4326_WGS84,
    });
  }

  function normalizeFeatureProperties(features: FeatureLike[]): void {
    features.forEach((feature) => {
      const name = feature.get("name");
      const text = feature.get("text");
      const isTextFeature = parseBoolean(feature.get("isTextFeature"));
      const geometry = feature.getGeometry();
      const hasIcon =
        typeof feature.get("iconId") === "string" &&
        String(feature.get("iconId")).length > 0;

      if (
        isTextFeature ||
        (text && geometry?.getType() === "Point" && !hasIcon)
      ) {
        const textContent = text || name;
        (feature as Feature).set("text", textContent);
        (feature as Feature).set("isTextFeature", true);
      }

      if (isDrawingFeature(feature)) {
        const olFeature = feature as Feature;
        olFeature.unset("__isSelected", true);
        olFeature.setStyle(
          createDrawingFeatureStyleFunction(olFeature.getStyle()),
        );
        olFeature.changed();
      } else if (parseBoolean(feature.get("isTextFeature"))) {
        (feature as Feature).setStyle(
          createTextFeatureStyle(String(feature.get("text") ?? "")),
        );
      }
    });
  }

  async function initialize(): Promise<void> {
    log.debug({
      title: "useOlKMZLayer",
      titleColor: LogPreDefinedColor.Rose,
      messages: [`Initializing KMZ layer ${layerId.value}`],
    });
    const positionStore = usePositionStore();

    try {
      const unzipped = await unzipKMZ();
      const { kmlContent, iconFiles } = extractKMLAndIcons(unzipped);

      const modifiedKML = replaceIconReferences(kmlContent, iconFiles);
      const features = parseKMLFeatures(modifiedKML, positionStore.crs.epsg);

      normalizeFeatureProperties(features);

      const source = new VectorSource({ features });
      if (olLayer.value) {
        olLayer.value.setSource(source);
      }

      log.debug({
        title: "useOlKMZLayer",
        titleColor: LogPreDefinedColor.Rose,
        messages: [
          `KMZ layer ${layerId.value} initialized with ${features.length} features`,
        ],
      });
    } catch (error) {
      const kmzError = toError(error);
      log.error({
        title: "useOlKMZLayer",
        titleColor: LogPreDefinedColor.Rose,
        messages: [`Failed to initialize KMZ layer ${layerId.value}`, kmzError],
      });
      onError(kmzError);
    }
  }

  const { addLayerToMap } = useAddLayerToMap(
    olLayer,
    zIndex,
    isVisible,
    opacity,
    olMap,
  );

  watch(
    () => olLayer.value,
    () => {
      addLayerToMap();
    },
    { immediate: true },
  );

  return {};
}
