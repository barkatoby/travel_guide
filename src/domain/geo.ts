import type { Coordinates } from "./places";

const EARTH_RADIUS_M = 6_371_008.8;
const rad = (deg: number) => (deg * Math.PI) / 180;

/** Luftlinie in Metern (Haversine). */
export function distanceMeters(a: Coordinates, b: Coordinates): number {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function pathLength(points: Coordinates[]): number {
  return points
    .slice(1)
    .reduce((sum, point, i) => sum + distanceMeters(points[i], point), 0);
}

export function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.round(meters / 10) * 10} m`;
  const km = meters / 1000;
  return `${km.toLocaleString("de-DE", { maximumFractionDigits: km < 10 ? 1 : 0 })} km`;
}

export type Bounds = [west: number, south: number, east: number, north: number];

export function boundsOf(points: Coordinates[]): Bounds | null {
  if (points.length === 0) return null;
  const lats = points.map((p) => p.lat);
  const lngs = points.map((p) => p.lng);
  return [
    Math.min(...lngs),
    Math.min(...lats),
    Math.max(...lngs),
    Math.max(...lats),
  ];
}

/** Links, die eine externe Karten-App mit dem Ziel öffnen. */
export function navigationLinks({ lat, lng }: Coordinates) {
  const target = `${lat},${lng}`;
  return [
    {
      label: "Google Maps",
      href: `https://www.google.com/maps/dir/?api=1&destination=${target}`,
    },
    {
      label: "Apple Karten",
      href: `https://maps.apple.com/?daddr=${target}`,
    },
    {
      label: "OpenStreetMap",
      href: `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=15/${lat}/${lng}`,
    },
  ];
}
