export interface ResolutionStep {
  /** Resolution of this step, in meters/pixel */
  resolution: number;
  /** Corresponding zoom level for this resolution step */
  zoom?: number;
  /** Name of the map product shown at this resolution/zoom */
  label?: string;
}
