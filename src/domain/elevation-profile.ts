import { distanceMeters } from "./geo";
import type { TrackPoint } from "./gpx";

export interface ProfilePoint {
  distanceM: number;
  elevationM: number;
}

/** Höhe über der zurückgelegten Strecke; leer ohne Höhenangaben. */
export function elevationProfile(track: TrackPoint[]): ProfilePoint[] {
  let distanceM = 0;
  const profile: ProfilePoint[] = [];
  track.forEach(([lng, lat, elevationM], i) => {
    if (i > 0) {
      const [fromLng, fromLat] = track[i - 1];
      distanceM += distanceMeters({ lng: fromLng, lat: fromLat }, { lng, lat });
    }
    if (elevationM !== null) profile.push({ distanceM, elevationM });
  });
  return profile.length > 1 ? profile : [];
}

/** Der Punkt, der einer Strecke am nächsten liegt. */
export function nearestPoint(profile: ProfilePoint[], distanceM: number) {
  return profile.reduce(
    (best, point, i) =>
      Math.abs(point.distanceM - distanceM) <
      Math.abs(profile[best].distanceM - distanceM)
        ? i
        : best,
    0,
  );
}
