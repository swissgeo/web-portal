import Crs from "@/crs/Crs";

/**
 * CRS that proj4 knows out of the box (EPSG:4326 and EPSG:3857), so it needs no proj4 definition.
 *
 * @abstract
 */
export default abstract class BuiltinCrs extends Crs {}
