export interface GeocodeResult {
  formattedAddress: string;
  coordinates: [number, number]; // [longitude, latitude]
  confidence: number;
}

export interface IGeocodingProvider {
  /**
   * Geocode an address string into coordinates
   */
  geocode(address: string): Promise<GeocodeResult[]>;

  /**
   * Reverse geocode coordinates into an address string
   */
  reverseGeocode(coordinates: [number, number]): Promise<GeocodeResult[]>;
}
