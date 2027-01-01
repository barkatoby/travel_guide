import type { Coordinates } from "@/domain/places";
import type {
  Highlight,
  ProfileInfo,
  RouteProfile,
} from "@/domain/route-profile";

/** Austausch zwischen Browser und eigenen Route Handlern. */
export interface RouteRequest {
  points: Coordinates[];
  avoidFerries: boolean;
  /** Seeweg einer Überfahrt statt Straße. */
  sea?: boolean;
  /** Kürzeste statt schnellster Strecke, mit mehr Schotter. */
  unpaved?: boolean;
  height?: number;
  width?: number;
  topSpeed?: number;
  profile?: RouteProfile;
  /** Eigene Orte, die eine schöne Route mitnehmen darf. */
  highlights?: Highlight[];
}

export interface RouteResult {
  path: Coordinates[];
  distanceM: number;
  durationS: number;
  hasFerry: boolean;
  /** Unbefestigte Meter; null, wenn der Dienst sie nicht nennt. */
  unpavedM: number | null;
  /** Nur bei sparsamen und schönen Routen. */
  info?: ProfileInfo;
}

export interface AddressHit {
  name: string;
  address: string;
  coordinates: Coordinates;
  countryCode: string;
}
