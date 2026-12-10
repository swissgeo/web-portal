import BuiltinCrs from "@/crs/BuiltinCrs";
import Crs from "@/crs/Crs";
import CrsBounds from "@/crs/CrsBounds";
import CustomCrs from "@/crs/CustomCrs";
import LV03Crs from "@/crs/LV03Crs";
import LV95Crs from "@/crs/LV95Crs";
import WebMercatorCrs from "@/crs/WebMercatorCrs";
import WGS84Crs from "@/crs/WGS84Crs";

export const LV95: LV95Crs = new LV95Crs();
export const LV03: LV03Crs = new LV03Crs();
export const WGS84: WGS84Crs = new WGS84Crs();
export const WEBMERCATOR: WebMercatorCrs = new WebMercatorCrs();

export type * from "@/crs/types";

/** All CRS available in this app */
export const allCrs: Crs[] = [LV95, LV03, WGS84, WEBMERCATOR];

export function getCrsByEpsg(epsg: string): Crs | undefined {
  return allCrs.find((crs) => crs.epsg === epsg);
}

export interface CrsCollection {
  LV95: LV95Crs;
  LV03: LV03Crs;
  WGS84: WGS84Crs;
  WEBMERCATOR: WebMercatorCrs;
  allCrs: Crs[];
}

const crs: CrsCollection = {
  LV95,
  LV03,
  WGS84,
  WEBMERCATOR,
  allCrs,
};
export { crs, BuiltinCrs, Crs, CrsBounds, CustomCrs };
export default crs;
