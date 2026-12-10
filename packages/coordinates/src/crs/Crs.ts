import proj4 from "proj4";

import type { SingleCoordinate } from "@/coordinatesUtils";

import CrsBounds from "@/crs/CrsBounds";

export interface CrsProps {
  /** EPSG:xxxx representation of this CRS, but only the numerical part (without the "EPSG:") */
  epsgNumber: number;
  /** Label to show users when they are dealing with this CRS (can be a translation key) */
  label: string;
  /**
   * Name of this CRS, if applicable, so that it can be tested against name in fields such as COG
   * metadata parsing.
   */
  technicalName?: string;
  /**
   * A string describing how proj4 should handle projection/reprojection of this CRS, in regard to
   * WGS84.
   */
  proj4transformationMatrix: string;
  /**
   * Bounds of this CRS, expressed in its own coordinates. It is possible to specify a custom center
   * to these bounds, so that the application starts at this custom center instead of the natural
   * center (when no coordinates are specified at startup).
   */
  bounds?: CrsBounds;
}

/**
 * Coordinate reference system (CRS): a coordinate system tied to the Earth by a datum, such as LV95
 * (EPSG:2056) or WGS84 (EPSG:4326).
 *
 * @abstract
 */
export default abstract class Crs {
  /** EPSG:xxxx representation of this CRS, but only the numerical part (without the "EPSG:") */
  public readonly epsgNumber: number;
  /** EPSG:xxxx representation of this CRS, used by most libraries (such as proj4, or OpenLayers) */
  public readonly epsg: string;
  /** Label to show users when they are dealing with this CRS (can be a translation key) */
  public readonly label: string;
  /**
   * Name of this CRS, if applicable, so that it can be tested against name in fields such as COG
   * metadata parsing.
   */
  public readonly technicalName?: string;
  /**
   * A string describing how proj4 should handle projection/reprojection of this CRS, in regard to
   * WGS84.
   */
  public readonly proj4transformationMatrix: string;
  /**
   * Bounds of this CRS, expressed in its own coordinates. It is possible to specify a custom center
   * to these bounds, so that the application starts at this custom center instead of the natural
   * center (when no coordinates are specified at startup).
   */
  public readonly bounds?: CrsBounds;

  constructor(args: CrsProps) {
    const {
      epsgNumber,
      label,
      proj4transformationMatrix,
      bounds,
      technicalName,
    } = args;
    this.epsgNumber = epsgNumber;
    this.epsg = `EPSG:${epsgNumber}`;
    this.label = label;
    this.proj4transformationMatrix = proj4transformationMatrix;
    this.bounds = bounds;
    this.technicalName = technicalName;
  }

  /**
   * Transforms the bounds of this CRS to be expressed in the wanted CRS
   *
   * @param crs The target CRS we want bounds expressed in
   * @returns Bounds, expressed in the target CRS, or undefined if bounds are undefined
   */
  getBoundsAs(crs: Crs): CrsBounds | undefined {
    if (this.bounds) {
      if (crs.epsg === this.epsg) {
        return this.bounds;
      }
      const newBottomLeft = proj4(this.epsg, crs.epsg, this.bounds.bottomLeft);
      const newTopRight = proj4(this.epsg, crs.epsg, this.bounds.topRight);
      let customCenter: SingleCoordinate | undefined;
      if (this.bounds.customCenter) {
        customCenter = proj4(this.epsg, crs.epsg, this.bounds.customCenter);
      }
      return new CrsBounds({
        lowerX: newBottomLeft[0],
        lowerY: newBottomLeft[1],
        upperX: newTopRight[0],
        upperY: newTopRight[1],
        customCenter,
      });
    }
    return;
  }

  isInBounds(x: number, y: number): boolean;
  isInBounds(coordinate: SingleCoordinate): boolean;

  /**
   * Tells if a coordinate is in bound of this CRS.
   *
   * Will return false if no bounds are defined for this CRS
   */
  isInBounds(xOrCoordinate: number | SingleCoordinate, y?: number): boolean {
    if (!this.bounds) {
      return false;
    }
    if (typeof xOrCoordinate === "number") {
      return this.bounds.isInBounds(xOrCoordinate, y);
    }
    return this.bounds.isInBounds(xOrCoordinate[0], xOrCoordinate[1]);
  }

  /**
   * Returns a rounded value of a coordinate value, in the context of this CRS. This enables us to
   * decide how many decimal points we want to keep for numbers after calculation within this CRS
   * (no need to keep values that are irrelevant to precision for most maps, such as below 1cm)
   *
   * @abstract
   * @param value A value to be rounded
   * @returns The rounded value, with desired remaining decimal point for this CRS
   */
  abstract roundCoordinateValue(value: number): number;
}
