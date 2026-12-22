export const NIGHT_SAFETY_CIVIL_TWILIGHT_DEGREES = process.env.NIGHT_SAFETY_CIVIL_TWILIGHT_DEGREES ? parseFloat(process.env.NIGHT_SAFETY_CIVIL_TWILIGHT_DEGREES) : 6.0;

/**
 * Validates coordinates to ensure they fall within acceptable ranges (-90 to 90 for lat, -180 to 180 for lng).
 */
export const validateCoordinates = (lat: number, lng: number): boolean => {
  if (typeof lat !== 'number' || typeof lng !== 'number') return false;
  if (isNaN(lat) || isNaN(lng)) return false;
  if (lat < -90 || lat > 90) return false;
  if (lng < -180 || lng > 180) return false;
  return true;
};

/**
 * Calculates solar elevation angle using simplified NOAA equations.
 * Returns elevation in degrees (positive = above horizon, negative = below).
 */
export const getSolarElevation = (lat: number, lng: number, timestampMs: number): number | null => {
  if (!validateCoordinates(lat, lng)) {
    return null;
  }

  const date = new Date(timestampMs);
  if (isNaN(date.getTime())) {
    return null;
  }

  // Fractional year in radians
  const startOfYear = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const diffMs = timestampMs - startOfYear.getTime();
  const days = diffMs / (1000 * 60 * 60 * 24);
  const isLeapYear = (date.getUTCFullYear() % 4 === 0 && date.getUTCFullYear() % 100 !== 0) || (date.getUTCFullYear() % 400 === 0);
  const daysInYear = isLeapYear ? 366 : 365;
  
  const fractionalYear = (2 * Math.PI / daysInYear) * (days - 1 + ((date.getUTCHours() - 12) / 24));

  // Equation of time (in minutes)
  const eqTime = 229.18 * (
    0.000075 
    + 0.001868 * Math.cos(fractionalYear) 
    - 0.032077 * Math.sin(fractionalYear) 
    - 0.014615 * Math.cos(2 * fractionalYear) 
    - 0.040849 * Math.sin(2 * fractionalYear)
  );

  // Solar declination (in radians)
  const declinationRad = 0.006918 
    - 0.399912 * Math.cos(fractionalYear) 
    + 0.070257 * Math.sin(fractionalYear) 
    - 0.006758 * Math.cos(2 * fractionalYear) 
    + 0.000907 * Math.sin(2 * fractionalYear) 
    - 0.002697 * Math.cos(3 * fractionalYear) 
    + 0.00148 * Math.sin(3 * fractionalYear);

  // Time offset in minutes
  const timeOffset = eqTime + (4 * lng);

  // True solar time in minutes
  const tst = (date.getUTCHours() * 60) + date.getUTCMinutes() + (date.getUTCSeconds() / 60) + timeOffset;

  // Solar hour angle in degrees
  let haDeg = (tst / 4) - 180;
  // Normalize
  while (haDeg < -180) haDeg += 360;
  while (haDeg > 180) haDeg -= 360;

  const haRad = haDeg * Math.PI / 180;
  const latRad = lat * Math.PI / 180;

  // Solar zenith angle (cosine)
  const cosZenith = Math.sin(latRad) * Math.sin(declinationRad) + Math.cos(latRad) * Math.cos(declinationRad) * Math.cos(haRad);
  
  // Elevation angle in degrees
  let elevationRad = Math.asin(Math.max(-1, Math.min(1, cosZenith)));
  return elevationRad * 180 / Math.PI;
};

export type TemporalState = 'DAY' | 'TRANSITION' | 'NIGHT' | 'UNKNOWN';

export const getTemporalState = (lat: number, lng: number, timestampMs: number): TemporalState => {
  const elevation = getSolarElevation(lat, lng, timestampMs);
  
  if (elevation === null) {
    return 'UNKNOWN';
  }

  // Cap twilight to a valid config range just in case
  const twilightBoundary = Math.max(0, Math.min(18, NIGHT_SAFETY_CIVIL_TWILIGHT_DEGREES));

  if (elevation > 0) {
    return 'DAY';
  } else if (elevation >= -twilightBoundary) {
    return 'TRANSITION';
  } else {
    return 'NIGHT';
  }
};
