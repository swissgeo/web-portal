/**
 * Geogesser: a hidden game. The user sees an aerial image of a random Swiss
 * place and clicks on the map where that place is. A click nearer to the place
 * gives more points.
 */

/**
 * LV95 center point of a settlement, from swissNAMES3D 2026
 * (point layer, OBJEKTART "Ort", STATUS "offiziell")
 */
export type GeogesserPlace = { name: string; coordinate: [number, number] };

export const GEOGESSER_PLACES: GeogesserPlace[] = [
  { name: "Bern", coordinate: [2_600_227, 1_199_675] },
  { name: "Zürich", coordinate: [2_683_500, 1_247_184] },
  { name: "Genève", coordinate: [2_500_226, 1_118_241] },
  { name: "Basel", coordinate: [2_611_212, 1_267_404] },
  { name: "Lausanne", coordinate: [2_538_331, 1_152_456] },
  { name: "Lugano", coordinate: [2_717_163, 1_095_981] },
  { name: "Luzern", coordinate: [2_665_966, 1_211_624] },
  { name: "St. Gallen", coordinate: [2_745_972, 1_254_367] },
  { name: "Chur", coordinate: [2_759_591, 1_191_142] },
  { name: "Sion", coordinate: [2_593_980, 1_120_186] },
  { name: "Neuchâtel", coordinate: [2_561_194, 1_204_634] },
  { name: "Fribourg", coordinate: [2_578_950, 1_183_901] },
  { name: "Winterthur", coordinate: [2_697_124, 1_261_685] },
  { name: "Thun", coordinate: [2_614_491, 1_178_759] },
  { name: "Biel/Bienne", coordinate: [2_585_470, 1_220_617] },
  { name: "Schaffhausen", coordinate: [2_689_736, 1_283_678] },
  { name: "Locarno", coordinate: [2_704_943, 1_114_040] },
  { name: "Bellinzona", coordinate: [2_722_412, 1_117_217] },
  { name: "Zug", coordinate: [2_681_653, 1_224_673] },
  { name: "Aarau", coordinate: [2_645_686, 1_249_247] },
  { name: "Solothurn", coordinate: [2_607_464, 1_228_555] },
  { name: "Interlaken", coordinate: [2_631_796, 1_170_489] },
  { name: "Zermatt", coordinate: [2_623_908, 1_096_776] },
  { name: "Davos", coordinate: [2_781_852, 1_185_223] },
  { name: "St. Moritz", coordinate: [2_784_225, 1_152_407] },
  { name: "Montreux", coordinate: [2_559_415, 1_142_337] },
  { name: "Brig-Glis", coordinate: [2_642_391, 1_129_576] },
  { name: "Olten", coordinate: [2_634_973, 1_244_524] },
  { name: "Frauenfeld", coordinate: [2_709_862, 1_268_385] },
  { name: "Altdorf", coordinate: [2_691_807, 1_193_017] },
  { name: "Delémont", coordinate: [2_593_292, 1_245_849] },
  { name: "Yverdon-les-Bains", coordinate: [2_538_993, 1_181_191] },
  { name: "Martigny", coordinate: [2_571_710, 1_105_567] },
  { name: "Baden", coordinate: [2_665_507, 1_258_455] },
  { name: "Grindelwald", coordinate: [2_645_921, 1_163_748] },
  { name: "Andermatt", coordinate: [2_688_561, 1_165_303] },
  { name: "Einsiedeln", coordinate: [2_699_239, 1_220_421] },
  { name: "Appenzell", coordinate: [2_749_068, 1_244_092] },
  { name: "Nyon", coordinate: [2_507_692, 1_137_431] },
  { name: "Vevey", coordinate: [2_554_212, 1_145_715] },
  { name: "Rapperswil-Jona", coordinate: [2_704_345, 1_231_507] },
  { name: "Arosa", coordinate: [2_770_935, 1_183_226] },
  { name: "Scuol", coordinate: [2_818_526, 1_187_031] },
  { name: "Poschiavo", coordinate: [2_801_699, 1_133_909] },
  { name: "Saas-Fee", coordinate: [2_638_012, 1_106_766] },
  { name: "La Chaux-de-Fonds", coordinate: [2_553_924, 1_217_063] },
  { name: "Engelberg", coordinate: [2_673_721, 1_186_029] },
  { name: "Sarnen", coordinate: [2_661_527, 1_194_265] },
];

/** The search text that starts the game */
export const GEOGESSER_TRIGGER = "geoguessinggame";

/** Largest distance in meters between the target and the settlement center */
export const GEOGESSER_MAX_OFFSET = 400;
export const GEOGESSER_MAX_POINTS = 5_000;
/** Distance in meters at which a guess keeps about 37% of the points */
export const GEOGESSER_DISTANCE_SCALE = 15_000;
/** Part of the points that each zoom-out step removes */
export const GEOGESSER_ZOOM_OUT_PENALTY = 0.15;
export const GEOGESSER_MAX_ZOOM_OUTS = 5;
export const GEOGESSER_MAX_ZOOM_INS = 5;
export const GEOGESSER_ROUND_SECONDS = 90;

/**
 * Width in meters of the area that the aerial image shows at the start. An
 * easier level shows more and gives fewer points.
 */
export const GEOGESSER_DIFFICULTIES = {
  easy: { width: 10_000, factor: 0.3 },
  medium: { width: 1_000, factor: 0.6 },
  hard: { width: 100, factor: 1 },
} as const;
export type GeogesserDifficulty = keyof typeof GEOGESSER_DIFFICULTIES;

export function isGeogesserTrigger(query: string): boolean {
  return query.trim().toLowerCase() === GEOGESSER_TRIGGER;
}

/**
 * A random place with a random offset, so that the image does not always show
 * the same town center.
 */
export function pickGeogesserTarget(random: () => number = Math.random): {
  name: string;
  coordinate: [number, number];
} {
  const place =
    GEOGESSER_PLACES[Math.floor(random() * GEOGESSER_PLACES.length)] ??
    GEOGESSER_PLACES[0]!;
  const offset = () => (random() * 2 - 1) * GEOGESSER_MAX_OFFSET;
  return {
    name: place.name,
    coordinate: [
      Math.round(place.coordinate[0] + offset()),
      Math.round(place.coordinate[1] + offset()),
    ],
  };
}

/** LV95 is a metric projection: the plane distance is the distance in meters */
export function geogesserDistance(
  from: readonly number[],
  to: readonly number[],
): number {
  return Math.hypot(to[0]! - from[0]!, to[1]! - from[1]!);
}

/** Share of the points removed by the zoom-out steps used in the round */
export function geogesserZoomPenalty(zoomOuts: number): number {
  return Math.min(1, Math.max(0, zoomOuts) * GEOGESSER_ZOOM_OUT_PENALTY);
}

/**
 * Scores a guess. `zoomOuts` is the furthest zoom-out step reached in the
 * round: zooming back in does not cancel the penalty.
 */
export function geogesserScore(
  distance: number,
  zoomOuts = 0,
  factor = 1,
): number {
  const distancePoints =
    GEOGESSER_MAX_POINTS * Math.exp(-distance / GEOGESSER_DISTANCE_SCALE);
  const penalty = 1 - geogesserZoomPenalty(zoomOuts);
  return Math.round(distancePoints * penalty * factor);
}

/** Resolution in meters per pixel of the aerial image */
export function geogesserPhotoResolution(
  width: number,
  photoWidth: number,
  zoomLevel: number,
): number {
  return (width / photoWidth) * 2 ** zoomLevel;
}

export function formatGeogesserDistance(distance: number): string {
  return distance >= 1000
    ? `${(distance / 1000).toFixed(1)} km`
    : `${Math.round(distance)} m`;
}
