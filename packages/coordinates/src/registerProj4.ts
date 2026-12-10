import type proj4 from "proj4";

import log from "@swissgeo/log";

import type CoordinateSystem from "@/proj/CoordinateSystem";

import { LV03, LV95, WEBMERCATOR } from "@/proj";

/**
 * Proj4 comes with [EPSG:4326]{@link https://epsg.org/crs_4326/WGS-84.html} as default projection.
 *
 * By default, this adds the two Swiss projections
 * ([LV95/EPSG:2056]{@link https://epsg.org/crs_2056/CH1903-LV95.html} and
 * [LV03/EPSG:21781]{@link https://epsg.org/crs_21781/CH1903-LV03.html}) and metric Web Mercator
 * ([EPSG:3857]{@link https://epsg.org/crs_3857/WGS-84-Pseudo-Mercator.html}) definitions to proj4
 *
 * Further projection can be added by settings the param projections (do not forget to include LV95,
 * LV03 and/or WebMercator if you intended to use them too)
 */
const registerProj4 = (
  proj4Instance: typeof proj4,
  projections: CoordinateSystem[] = [WEBMERCATOR, LV95, LV03],
): void => {
  // adding projection defining a transformation matrix to proj4 (each coordinate system documents
  // the sources of its matrix)
  projections
    .filter((projection) => projection.proj4transformationMatrix)
    .forEach((projection) => {
      try {
        proj4Instance.defs(
          projection.epsg,
          projection.proj4transformationMatrix,
        );
      } catch (err) {
        const error = err ? (err as Error) : new Error("Unknown error");
        log.error(
          "Error while setting up projection in proj4",
          projection.epsg,
          error,
        );
        throw error;
      }
    });
};

export { registerProj4 };
export default registerProj4;
