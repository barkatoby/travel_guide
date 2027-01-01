/** Fahrzeug und die Werte, mit denen eine Route berechnet wird. */

import { vehicleModel } from "./vehicle-models";

/** Zuschlag auf die Höhe, weil Karten und Messungen ungenau sind. */
export const HEIGHT_RESERVE_M = 0.1;
export const DEFAULT_TRAILER_SPEED_KMH = 80;

export interface VehicleSpec {
  id: string;
  name: string;
  height_m: number;
  width_m: number;
  length_m: number | null;
  roof_height_m: number;
  trailer_height_m: number | null;
  trailer_width_m: number | null;
  trailer_length_m: number | null;
  trailer_max_speed_kmh: number | null;
  consumption_l_100km?: number | null;
  tank_l?: number | null;
  model?: string | null;
}

/** Kopie an der Reise, damit alle Mitglieder gleich rechnen. */
export interface TripVehicle {
  vehicleId: string;
  name: string;
  height: number;
  width: number;
  topSpeed: number | null;
  /** Liter je 100 km und Tankinhalt, für die Tankstopps. */
  consumption: number | null;
  tankL: number | null;
}

const positive = (value: unknown) => (Number(value) > 0 ? Number(value) : null);

const round = (value: number) => Math.round(value * 100) / 100;

export const hasTrailer = (v: VehicleSpec) =>
  [
    v.trailer_height_m,
    v.trailer_width_m,
    v.trailer_length_m,
    v.trailer_max_speed_kmh,
  ].some((value) => value != null);

export function tripVehicle(v: VehicleSpec): TripVehicle {
  return {
    vehicleId: v.id,
    name: v.name,
    height: round(
      Math.max(
        Number(v.height_m) + Number(v.roof_height_m),
        Number(v.trailer_height_m ?? 0),
      ) + HEIGHT_RESERVE_M,
    ),
    width: round(Math.max(Number(v.width_m), Number(v.trailer_width_m ?? 0))),
    topSpeed: hasTrailer(v)
      ? (v.trailer_max_speed_kmh ?? DEFAULT_TRAILER_SPEED_KMH)
      : null,
    consumption: positive(v.consumption_l_100km),
    // Beim bekannten Modell zählt die Herstellerangabe.
    tankL: vehicleModel(v.model)?.tankL ?? positive(v.tank_l),
  };
}

/** Liest die gespeicherte Kopie; alles Unbrauchbare zählt als „kein Fahrzeug“. */
export function parseTripVehicle(value: unknown): TripVehicle | null {
  const v = value as Partial<TripVehicle> | null | undefined;
  return v &&
    typeof v.vehicleId === "string" &&
    typeof v.height === "number" &&
    typeof v.width === "number"
    ? {
        vehicleId: v.vehicleId,
        name: typeof v.name === "string" ? v.name : "",
        height: v.height,
        width: v.width,
        topSpeed: typeof v.topSpeed === "number" ? v.topSpeed : null,
        consumption: positive(v.consumption),
        tankL: positive(v.tankL),
      }
    : null;
}
