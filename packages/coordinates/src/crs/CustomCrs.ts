import type { CrsProps } from "@/crs/Crs";

import Crs from "@/crs/Crs";

export interface CustomCrsProps extends CrsProps {
  /** proj4 definition of this CRS, used to transform coordinates from and to other CRS. */
  proj4Definition: string;
}

/**
 * CRS not built into proj4, so it carries its own proj4 definition (see registerProj4).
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
