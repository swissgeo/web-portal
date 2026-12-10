import type proj4 from "proj4";

import log from "@swissgeo/log";

import type CustomCrs from "@/crs/CustomCrs";

import { LV03, LV95 } from "@/crs";

/**
 * Adds the definitions of custom CRS to proj4 (see CustomCrs and BuiltinCrs).
 */
const registerProj4 = (
  proj4Instance: typeof proj4,
  crsList: CustomCrs[] = [LV95, LV03],
): void => {
  crsList.forEach((crs) => {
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
