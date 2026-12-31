import { geoDistance, geoInterpolate } from "d3-geo";
import type { LineString } from "geojson";

/** Longitude, then latitude, in degrees. */
export type LonLat = [number, number];

const EARTH_RADIUS_KM = 6371.0088;

export function distanceKm(a: LonLat, b: LonLat): number {
  return geoDistance(a, b) * EARTH_RADIUS_KM;
}

/**
 * The first `fraction` of the direct (great-circle) line from a to b.
 * d3-geo treats the segment between two coordinates as a great-circle arc, so
 * each projection bends it, and cuts it at the map edge, by itself.
 */
export function routeLine(a: LonLat, b: LonLat, fraction = 1): LineString {
  const end = fraction >= 1 ? b : geoInterpolate(a, b)(fraction);
  return { type: "LineString", coordinates: [a, end] };
}

export function formatLonLat([lon, lat]: LonLat): string {
  const ns = lat >= 0 ? "N" : "S";
  const ew = lon >= 0 ? "E" : "W";
  return `${Math.abs(lat).toFixed(1)}°${ns} ${Math.abs(lon).toFixed(1)}°${ew}`;
}
