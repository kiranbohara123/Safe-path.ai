export interface StaticMapOptions {
  width: number;
  height: number;
  zoom?: number;
  path?: [number, number][]; // [longitude, latitude] array to draw
  markers?: [number, number][];
}

export interface IMapProvider {
  /**
   * Generates a static map image URL
   */
  getStaticMapUrl(options: StaticMapOptions): string;
}
