import type { FlatExtent } from "@swissgeo/shared";
import type { Geometry, GeometryCollection } from "geojson";

import log from "@swissgeo/log";
import {
  describeLayerOrigin,
  FEATURE_INFO_CLICK_BOX_SIZE_PX,
} from "@swissgeo/shared";

import type {
  FeatureData,
  IdentifyFeature,
  LayerRequest,
  LayerSource,
  WMSLayerRequest,
} from "@/types";

import {
  FEATURE_LIMIT,
  IDENTIFY_DPI,
  LAYER_ERROR_FEATURE_ID,
} from "@/constants";
import { useFeaturesStore } from "@/stores/feature";
import { toHtmlContent } from "@/utils/htmlContent";
import { sourcesToLayerRequests } from "@/utils/sourceToLayerRequest";

interface IdentifyResponse {
  results: Array<{
    id: string | number;
    geometry: Exclude<Geometry, GeometryCollection>;
  }>;
}

/**
 * Converts a WMS GML answer to GeoJSON. The caller gives it, this package does not import ol.
 * A feature can carry a label, used when its attributes hold no name.
 */
export type GmlReader = (gml: string) => WmsGetFeatureInfoResponse;

export interface SelectFeaturesOptions {
  limit?: number;
  abortSignal?: AbortSignal;
  readGml?: GmlReader;
}

interface WmsGetFeatureInfoResponse {
  features?: Array<{
    type: "Feature";
    id?: string;
    label?: string;
    properties?: Record<string, unknown> | null;
    geometry?: Exclude<Geometry, GeometryCollection> | null;
  }>;
}

export async function selectFeatures(
  extent: FlatExtent,
  epsgNumber: number,
  lang: string,
  layers: LayerSource[],
  options: SelectFeaturesOptions = {},
): Promise<void> {
  const { abortSignal } = options;
  // The WMS capability dict is read once per click.
  const requests = sourcesToLayerRequests(
    layers,
    useFeaturesStore().wmsCapabilitiesByUuid,
  );
  const results = await Promise.allSettled(
    requests.map((layerRequest) =>
      getFeaturesForOneLayer(layerRequest, extent, epsgNumber, lang, options),
    ),
  );

  // A newer click or a close aborted this one, its results are stale
  if (abortSignal?.aborted) {
    return;
  }

  const storePayload: Record<string, FeatureData[]> = {};

  for (let i = 0; i < results.length; i++) {
    const result = results[i]!;
    const layer = layers[i]!;

    if (result.status === "fulfilled" && result.value.length > 0) {
      storePayload[layer.layerUuid] = result.value;
    } else if (result.status === "rejected") {
      const err = result.reason;
      log.error(err);
      storePayload[layer.layerUuid] = [
        {
          featureId: LAYER_ERROR_FEATURE_ID,
          geometry: null,
          content: { kind: "unavailable" },
        },
      ];
    }
  }

  useFeaturesStore().setSelection(storePayload);
}

function missingExternalIdsError(layerRequest: LayerRequest): Error {
  return new Error(
    `No externalIds on distribution ${layerRequest.distributionId} (${describeLayerOrigin(layerRequest.origin)})`,
  );
}

// only exported for testing purpose, we only use identify outside this file
export async function getFeaturesForOneLayer(
  layerRequest: LayerRequest | WMSLayerRequest,
  extent: FlatExtent,
  epsgNumber: number,
  lang: string,
  options: SelectFeaturesOptions = {},
): Promise<FeatureData[]> {
  const { limit = FEATURE_LIMIT, abortSignal } = options;
  // features are already part of the request, we don't do anything more than format everything.
  if (layerRequest.preResolvedFeatures) {
    return layerRequest.preResolvedFeatures.slice(0, limit).map((feature) => ({
      featureId: String(feature.id ?? crypto.randomUUID()),
      label: feature.id ? String(feature.id) : undefined,
      geometry: feature.geometry as Exclude<Geometry, GeometryCollection>,
      content: { kind: "json", properties: feature.properties ?? {} },
    }));

    // this means we've an identify url, we use an Identify here
  } else if (layerRequest.baseUrl) {
    if (!layerRequest.externalId || !layerRequest.urlTemplate) {
      throw missingExternalIdsError(layerRequest);
    }
    // the baseUrl may or may not carry a trailing slash, depending on the
    // service's `describes` href — normalize before joining with `identify`
    const identifyBase = layerRequest.baseUrl.replace(/\/+$/, "");
    // mapExtent and imageDisplay give the map scale, so identify only returns
    // the features that are visible at this scale. The click box is enough
    // for that: its size in pixels and in map units give the same scale.
    const boxSizePx = FEATURE_INFO_CLICK_BOX_SIZE_PX;
    const identifyUrl = `${identifyBase}/identify?layers=all:${layerRequest.externalId}&sr=${epsgNumber}&geometry=${extent.join(",")}&geometryFormat=geojson&geometryType=esriGeometryEnvelope&limit=${limit}&tolerance=0&returnGeometry=true&lang=${lang}&mapExtent=${extent.join(",")}&imageDisplay=${boxSizePx},${boxSizePx},${IDENTIFY_DPI}`;
    const identifyResult = await fetch(identifyUrl, { signal: abortSignal });
    if (identifyResult.status !== 200) {
      throw new Error(
        `[Identify Request]: getting a ${identifyResult.status} code when running identify for ${describeLayerOrigin(layerRequest.origin)}`,
      );
    }

    const { results = [] }: IdentifyResponse = await identifyResult.json();
    // Some layers return the same feature more than once
    const identifyFeatures = results.filter(
      (feature, index) =>
        results.findIndex(({ id }) => id === feature.id) === index,
    );

    return getPopupFromIdentifyFeature(
      identifyFeatures,
      layerRequest.urlTemplate,
      lang,
      abortSignal,
    );

    // last supported case: this is a wms layer which supports GetFeatureInfo
    // We skip layers that are not supported in our current projection.
  } else {
    return await getFeaturesFromWmsServer(
      layerRequest as WMSLayerRequest,
      epsgNumber,
      lang,
      extent,
      { ...options, limit },
    );
  }
}

const JSON_FORMAT = "application/json";
const GML_FORMAT = "application/vnd.ogc.gml";
const HTML_FORMAT = "text/html";
const PLAIN_TEXT_FORMAT = "text/plain";

// JSON and GML carry the geometry for the map highlight, HTML and plain text do not.
// MapServer (e.g. geodienste.ch) offers no JSON, only GML.
// The frontend sets this order on purpose: servers list their formats in any order.
function pickFormat(
  formats: string[],
  canReadGml: boolean,
): string | undefined {
  const json = formats.find(
    (format) => format === JSON_FORMAT || format.startsWith(`${JSON_FORMAT};`),
  );
  if (json) {
    return json;
  }
  if (canReadGml && formats.includes(GML_FORMAT)) {
    return GML_FORMAT;
  }
  // We have wms layers with nothing more than html popups
  return formats.find(
    (format) => format === HTML_FORMAT || format === PLAIN_TEXT_FORMAT,
  );
}

async function readFeatureCollection(
  response: Response,
  format: string,
  readGml?: GmlReader,
): Promise<WmsGetFeatureInfoResponse> {
  if (format === GML_FORMAT && readGml) {
    return readGml(await response.text());
  }
  return response.json();
}

//version pattern
const versionPatterns = /^\d+\.\d+\.\d+$/;

//function to check if the version is older than 1.3.0
function lt130(version: string) {
  const base = [1, 3, 0];
  // the WMS version should be a valid version at this point, but we keep the security just in case.
  if (!versionPatterns.test(version)) {
    log.warn(
      `[WMS GetFeatureInfo Version] Version received (${version}) is not a valid version.`,
    );
    return;
  }
  const [major, minor, patch] = version
    .split(".")
    .map((num: string) => Number(num));
  return (
    major < base[0] ||
    (major === base[0] &&
      (minor < base[1] || (minor === base[1] && patch < base[2])))
  );
}

function buildWmsGetFeatureInfoUrl(
  wmsRequest: WMSLayerRequest,
  wmsLayers: string,
  epsgNumber: number,
  featureLimit: number,
  lang: string,
  extent: FlatExtent,
  format: string,
): string {
  // base Params are always the same. We separated the version dependent params from the other variable
  // params to make it slightly easier to read. Version is in the version params because it feels right to
  // put it there :)
  const params: Record<string, string> = {
    SERVICE: "WMS",
    REQUEST: "GetFeatureInfo",
    WIDTH: "100",
    HEIGHT: "100",
    TOLERANCE: "10",
    BUFFER: "10",
    FI_POINT_TOLERANCE: "10",
    FI_LINE_TOLERANCE: "10",
    FI_POLYGON_TOLERANCE: "10",
    VERSION: versionPatterns.test(wmsRequest.wmsVersion)
      ? wmsRequest.wmsVersion
      : "1.3.0",
    LAYERS: wmsLayers,
    QUERY_LAYERS: wmsLayers,
    BBOX: extent.join(","),
    FEATURE_COUNT: String(featureLimit),
    LANG: lang,
    INFO_FORMAT: format,
  };
  if (lt130(params.VERSION)) {
    params["SRS"] = `EPSG:${epsgNumber}`;
    params["X"] = "50";
    params["Y"] = "50";
  } else {
    params["CRS"] = `EPSG:${epsgNumber}`;
    params["I"] = "50";
    params["J"] = "50";
  }

  // Real WMS OnlineResource hrefs usually end with a "?" or already carry
  // query params — naive string concatenation would produce a broken
  // "...??SERVICE=..." query. Normalizing through URL handles every shape.
  const url = new URL(wmsRequest.wmsGetFeatureInfo.baseUrl);
  url.search = new URLSearchParams(params).toString();
  return url.toString();
}

export function getPopupFromIdentifyFeature(
  identifyFeatures: IdentifyFeature[],
  urlTemplate: string,
  lang: string,
  abortSignal?: AbortSignal,
) {
  return Promise.all(
    identifyFeatures.map(
      async (feature): Promise<FeatureData> => ({
        featureId: String(feature.id),
        geometry: feature.geometry,
        label:
          feature.properties?.label ||
          feature.properties?.name ||
          String(feature.id),
        content: await getPopupContent(
          urlTemplate!
            .replace("{featureId}", String(feature.id))
            .replace("{lang}", lang),
          abortSignal,
        ),
      }),
    ),
  );
}

// A popup that does not load keeps its feature, with a "not available" note
async function getPopupContent(
  popupUrl: string,
  abortSignal?: AbortSignal,
): Promise<FeatureData["content"]> {
  try {
    const response = await fetch(popupUrl, { signal: abortSignal });
    if (response.status !== 200) {
      log.warn(
        `[Popup Request]: getting a ${response.status} code for ${popupUrl}`,
      );
      return { kind: "unavailable" };
    }
    return toHtmlContent(await response.text(), true, true);
  } catch (error) {
    log.warn(`[Popup Request]: ${popupUrl} failed: ${String(error)}`);
    return { kind: "unavailable" };
  }
}

// This is used by the state import, to create an identify response from the state's
// stored ids. This allows us to not have to store geometries in the state at the cost of one
// query per layer on startup.

export async function createIdentifyResponse(
  featureIds: string[],
  externalId: string,
): Promise<IdentifyFeature[]> {
  try {
    const apiBaseUrl = process.env.NUXT_GEOADMIN_API_BASE_URL;
    const getFeaturesUrl = `${apiBaseUrl}/rest/services/ech/MapServer/${externalId}/${featureIds.join(",")}`;
    const result = await fetch(getFeaturesUrl);
    if (result.status !== 200) {
      log.warn(
        `Couldn't reach the getFeatures server for layer ${externalId}. Either the server is down, or the layer doesn't exist.`,
      );
      return [];
    }
    const { results = [] }: IdentifyResponse = await result.json();
    return results.map(({ id, geometry }) => ({ id, geometry }));
  } catch (error) {
    log.error(
      `[create identify response] unexpected error ${error.toString()} while attempting to create an identify response`,
    );
  }
  return [];
}

async function getFeaturesFromWmsServer(
  layerRequest: WMSLayerRequest,
  epsgNumber: number,
  lang: string,
  extent: FlatExtent,
  { limit, abortSignal, readGml }: SelectFeaturesOptions & { limit: number },
) {
  const wmsRequest = layerRequest as WMSLayerRequest;
  if (!wmsRequest.wmsGetFeatureInfo || !wmsRequest.availableCrs) {
    log.debug(
      `[GetFeaturesForOneLayer] necessary information for GetFeatureInfo for ${describeLayerOrigin(wmsRequest.origin)} is not sufficient`,
    );
    return [];
  }
  if (!wmsRequest.availableCrs.includes(`EPSG:${epsgNumber}`)) {
    log.debug(
      `[GetFeaturesForOneLayer] ${describeLayerOrigin(wmsRequest.origin)} is not supported in the current projection.`,
    );
    return [];
  }
  const format = pickFormat(wmsRequest.wmsGetFeatureInfo.formats, !!readGml);
  if (!format) {
    log.debug(
      `[GetFeaturesForOneLayer] Unsupported format. No format in [${wmsRequest.wmsGetFeatureInfo.formats.join(",")}] supported. We are expecting JSON, GML, HTML or plain text`,
    );
    return [];
  }

  const wmsLayers = wmsRequest.layerName ?? wmsRequest.externalId;
  if (!wmsLayers) {
    throw missingExternalIdsError(wmsRequest);
  }
  const requestUrl = buildWmsGetFeatureInfoUrl(
    wmsRequest,
    wmsLayers,
    epsgNumber,
    limit,
    lang,
    extent,
    format,
  );

  const featureInfoResult = await fetch(requestUrl, {
    signal: abortSignal,
    method: wmsRequest.wmsGetFeatureInfo.method,
  });
  if (featureInfoResult.status !== 200) {
    throw new Error(
      `[GetFeatureInfo Request]: getting a ${featureInfoResult.status} code when running identify for ${describeLayerOrigin(wmsRequest.origin)}`,
    );
  }
  if (format.startsWith(JSON_FORMAT) || format === GML_FORMAT) {
    const body = await readFeatureCollection(
      featureInfoResult,
      format,
      readGml,
    );
    // Only the GeoJSON FeatureCollection shape is supported. An unrecognized
    // shape is a warn + drop, an empty FeatureCollection is a normal silent [].
    if (!Array.isArray(body.features)) {
      log.warn(
        `[GetFeatureInfo Request]: unexpected response shape for ${describeLayerOrigin(wmsRequest.origin)} (expected a GeoJSON FeatureCollection)`,
      );
      return [];
    }
    const wmsFeatures: FeatureData[] = body.features.map((feature) => {
      const properties = feature.properties ?? {};
      const ownId =
        feature.id ??
        properties.id ??
        properties.identifier ??
        properties.name ??
        properties.label;
      return {
        featureId: String(ownId ?? crypto.randomUUID()),
        // The label of the reader is no id: several features can share it.
        // Without any label, the panel names the feature by its number
        label: ownId ? String(ownId) : feature.label,
        geometry: feature.geometry ?? null,
        content: {
          kind: "json" as const,
          properties,
        },
      };
    });
    return wmsFeatures;
  } else {
    const body = await featureInfoResult.text();
    // MapServer answers an empty body when the click hits no object
    if (!body.trim()) {
      return [];
    }
    return [
      {
        featureId: crypto.randomUUID(),
        geometry: null,
        // External WMS HTML goes through the sanitizer of the viewer
        content: toHtmlContent(body, false, false),
      },
    ];
  }
}
