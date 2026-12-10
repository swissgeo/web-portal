import type proj4 from "proj4";

import log from "@swissgeo/log";

import type Crs from "@/crs/Crs";

import { LV03, LV95, WEBMERCATOR } from "@/crs";

/**
 * Proj4 comes with [EPSG:4326]{@link https://epsg.org/crs_4326/WGS-84.html} as default CRS.
 *
 * By default, this adds the two Swiss CRS
 * ([LV95/EPSG:2056]{@link https://epsg.org/crs_2056/CH1903-LV95.html} and
 * [LV03/EPSG:21781]{@link https://epsg.org/crs_21781/CH1903-LV03.html}) and metric Web Mercator
 * ([EPSG:3857]{@link https://epsg.org/crs_3857/WGS-84-Pseudo-Mercator.html}) definitions to proj4
 *
 * Further CRS can be added by setting the param crsList (do not forget to include LV95,
 * LV03 and/or WebMercator if you intended to use them too)
 */
const registerProj4 = (
  proj4Instance: typeof proj4,
  crsList: Crs[] = [WEBMERCATOR, LV95, LV03],
): void => {
  // adding each CRS proj4 definition to proj4 (each CRS documents the sources of its definition)
  crsList
    .filter((crs) => crs.proj4Definition)
    .forEach((crs) => {
      try {
        proj4Instance.defs(crs.epsg, crs.proj4Definition);
      } catch (err) {
        const error = err ? (err as Error) : new Error("Unknown error");
        log.error("Error while setting up CRS in proj4", crs.epsg, error);
        throw error;
      }
    });
};

export { registerProj4 };
export default registerProj4;
