import type { Coordinates } from "@/domain/places";

/** Austausch zwischen Browser und eigenen Route Handlern. */
export interface RouteRequest {
  points: Coordinates[];
  avoidFerries: boolean;
  /** Kürzeste statt schnellster Strecke, mit mehr Schotter. */
  unpaved?: boolean;
  height?: number;
  width?: number;
  topSpeed?: number;
}

export interface RouteResult {
  path: Coordinates[];
  distanceM: number;
  durationS: number;
  hasFerry: boolean;
  /** Unbefestigte Meter; null, wenn der Dienst sie nicht nennt. */
  unpavedM: number | null;
}

export interface AddressHit {
  name: string;
  address: string;
  coordinates: Coordinates;
  countryCode: string;
}
