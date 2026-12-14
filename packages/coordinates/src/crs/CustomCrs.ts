import type { CrsProps } from "@/crs/Crs";

import Crs from "@/crs/Crs";

export interface CustomCrsProps extends CrsProps {
  /** proj4 definition of this CRS, used to transform coordinates from and to other CRS. */
  proj4Definition: string;
}

/**
 * CRS that proj4 doesn't know out of the box. It has its own proj4 definition, which must be added
 * to proj4 with registerProj4 before use.
 *
 * @abstract
 */
export default abstract class CustomCrs extends Crs {
  /** proj4 definition of this CRS, used to transform coordinates from and to other CRS. */
  public readonly proj4Definition: string;

  constructor(args: CustomCrsProps) {
    const { proj4Definition, ...crsProps } = args;
    super(crsProps);
    this.proj4Definition = proj4Definition;
  }
}
