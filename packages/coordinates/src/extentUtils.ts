import type { FlatExtent, NormalizedExtent } from "@swissgeo/shared";
import type { Extent } from "ol/extent";

import { round } from "@swissgeo/numbers";
import { bbox, bboxClip, bboxPolygon, buffer, point } from "@turf/turf";
import Polygon, { fromExtent } from "ol/geom/Polygon";
import proj4 from "proj4";

import type { SingleCoordinate } from "@/coordinatesUtils";
import type { Crs } from "@/crs";

import { WGS84 } from "@/crs";

/**
 * @param fromCrs CRS currently used to describe the extent
 * @param toCrs Target CRS we want the extent be expressed in
 * @param extent An extent, described as `[minx, miny, maxx, maxy].` or `[[minx, miny], [maxx,
 *   maxy]]`
 * @returns The reprojected extent
 */
export function projExtent<T extends FlatExtent | NormalizedExtent>(
  fromCrs: Crs,
  toCrs: Crs,
  extent: T,
): T {
  if (extent.length === 4) {
    const bottomLeft = proj4(fromCrs.epsg, toCrs.epsg, [
      extent[0],
      extent[1],
    ]) as SingleCoordinate;
    const topRight = proj4(fromCrs.epsg, toCrs.epsg, [
      extent[2],
      extent[3],
    ]) as SingleCoordinate;
    return [...bottomLeft, ...topRight].map((value) =>
      toCrs.roundCoordinateValue(value),
    ) as T;
  } else if (extent.length === 2) {
    const bottomLeft = proj4(fromCrs.epsg, toCrs.epsg, extent[0]).map((value) =>
      toCrs.roundCoordinateValue(value),
    );
    const topRight = proj4(fromCrs.epsg, toCrs.epsg, extent[1]).map((value) =>
      toCrs.roundCoordinateValue(value),
    );
    return [bottomLeft, topRight] as T;
  }
  return extent;
}

/**
 * Return an extent normalized to [[x, y], [x, y]] from a flat extent
 *
 * @param extent Extent to normalize
 * @returns Extent in the form [[x, y], [x, y]]
 */
export function normalizeExtent(
  extent: FlatExtent | NormalizedExtent,
): NormalizedExtent {
  let extentNormalized = extent;
  if (extent?.length === 4) {
    // convert to the flat extent to [[x, y], [x, y]]
    extentNormalized = [
      [extent[0], extent[1]],
      [extent[2], extent[3]],
    ];
  }
  return extentNormalized as NormalizedExtent;
}

/**
 * Flatten extent
 *
 * @param extent Extent to flatten
 * @returns Flatten extent in from [minx, miny, maxx, maxy]
 */
export function flattenExtent(
  extent: FlatExtent | NormalizedExtent,
): FlatExtent {
  let flattenExtent = extent;
  if (extent?.length === 2) {
    flattenExtent = [...extent[0], ...extent[1]];
  }
  return flattenExtent as FlatExtent;
}

/**
 * Get the intersection of the extent with the current CRS, as a flatten extent expressed in the
 * current CRS
 *
 * @param extent Such as [minx, miny, maxx, maxy]. or [bottomLeft, topRight]
 * @param extentCrs
 * @param currentCrs
 */
export function getExtentIntersectionWithCurrentCrs(
  extent: FlatExtent | NormalizedExtent,
  extentCrs: Crs,
  currentCrs: Crs,
): FlatExtent | undefined {
  if (
    (extent?.length !== 4 && extent?.length !== 2) ||
    !extentCrs ||
    !currentCrs ||
    !currentCrs.bounds
  ) {
    return undefined;
  }
  let currentCrsAsExtentCrs: FlatExtent = currentCrs.bounds
    .flatten as FlatExtent;
  if (extentCrs.epsg !== currentCrs.epsg) {
    // We used to reproject the extent here, but there's problem arising if current CRS is LV95 and
    // the extent is going a little bit out of Switzerland.
    // As LV95 is quite location-locked, the further we get, the bigger the mathematical errors start growing.
    // So to counteract that, we transform the current CRS bounds in the extent CRS to do the comparison.
    currentCrsAsExtentCrs = projExtent(
      currentCrs,
      extentCrs,
      currentCrsAsExtentCrs,
    );
  }
  let intersectionOfExtents = bbox(
    bboxClip(bboxPolygon(currentCrsAsExtentCrs), flattenExtent(extent)),
  );

  if (
    !intersectionOfExtents ||
    intersectionOfExtents.length !== 4 ||
    intersectionOfExtents.every((value) => Math.abs(value) === Infinity)
  ) {
    return undefined;
  }
  if (extentCrs.epsg !== currentCrs.epsg) {
    // if we transformed the current CRS extent above, we now need to output the correct CRS
    intersectionOfExtents = projExtent(
      extentCrs,
      currentCrs,
      intersectionOfExtents,
    );
  }

  return intersectionOfExtents;
}

export function getExtentCenter(
  extent: FlatExtent | NormalizedExtent,
): SingleCoordinate {
  const [topLeft, bottomRight] = normalizeExtent(extent);
  return [(topLeft[0] + bottomRight[0]) / 2, (topLeft[1] + bottomRight[1]) / 2];
}

interface ConfigCreatePixelExtentAround {
  /**
   * Number of pixels the extent should be (if s100 is given, a box of 100x100 pixels with the
   * coordinate at its center will be returned)
   */
  size: number;
  /** Where the center of the "size" pixel(s) extent should be. */
  coordinate: SingleCoordinate;
  /** CRS used to describe the coordinates */
  crs: Crs;
  /** Current map resolution, necessary to calculate how much distance "size" pixel(s) means. */
  resolution: number;
  /** Tells if the extent's value should be rounded before being returned. Default is `false` */
  rounded?: boolean;
}

export function createPixelExtentAround(
  config: ConfigCreatePixelExtentAround,
): FlatExtent | undefined {
  const { size, coordinate, crs, resolution, rounded = false } = config;
  if (!size || !coordinate || !crs || !resolution) {
    return undefined;
  }
  let coordinatesWgs84 = coordinate;
  if (crs.epsg !== WGS84.epsg) {
    coordinatesWgs84 = proj4(crs.epsg, WGS84.epsg, coordinate);
  }
  const bufferAround = buffer(
    point(coordinatesWgs84),
    // sphere of the wanted number of pixels as radius around the coordinate
    size * resolution,
    { units: "meters" },
  );
  if (!bufferAround) {
    return undefined;
  }
  const extent: FlatExtent = projExtent(
    WGS84,
    crs,
    bbox(bufferAround) as FlatExtent,
  );

  if (rounded) {
    return extent.map((value: number) => round(value)) as FlatExtent;
  }
  return extent;
}

export interface ExtentUtils {
  projExtent: typeof projExtent;
  normalizeExtent: typeof normalizeExtent;
  flattenExtent: typeof flattenExtent;
  getExtentIntersectionWithCurrentCrs: typeof getExtentIntersectionWithCurrentCrs;
  createPixelExtentAround: typeof createPixelExtentAround;
  getExtentCenter: typeof getExtentCenter;
}

const extentUtils: ExtentUtils = {
  projExtent,
  normalizeExtent,
  flattenExtent,
  getExtentIntersectionWithCurrentCrs,
  createPixelExtentAround,
  getExtentCenter,
};

/**
 * Create a polygon with a hole. The outer ring is provided by outerExtent and the hole ring is provided by innerExtent
 */
export function createCutoutGeometry(outerExtent: Extent, innerExtent: Extent) {
  const outerRing = fromExtent(outerExtent).getCoordinates()[0];
  const innerRing = fromExtent(innerExtent).getCoordinates()[0];
  if (!outerRing || !innerRing) {
    return null;
  }
  return new Polygon([outerRing, innerRing]);
}

export { extentUtils };
export default extentUtils;
