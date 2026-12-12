import type { Location } from './types';

const toRad = (v: number) => (v * Math.PI) / 180;

/** Haversine distance in kilometers between two geo points. */
export function distanceKm(a: Pick<Location, 'lat' | 'lng'>, b: Pick<Location, 'lat' | 'lng'>): number {
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function formatDistance(km: number): string {
  if (km < 1) return `${Math.round(km * 1000)} م`;
  return `${km.toFixed(km < 10 ? 1 : 0)} كم`;
}

export function estimateEtaMinutes(km: number): number {
  // Simple urban estimate: 28 km/h average + 5 min pickup buffer.
  return Math.max(5, Math.round((km / 28) * 60) + 5);
}
