/**
 * Rollen und Rechte innerhalb einer Reise (Lastenheft, Abschnitt 2.1).
 *
 * Diese Regeln steuern nur, was die Oberfläche anbietet. Durchgesetzt werden
 * sie in der Datenbank über Row Level Security (docs/adr/0003).
 */
export const TRIP_ROLES = ["owner", "editor", "viewer"] as const;
export type TripRole = (typeof TRIP_ROLES)[number];

export const TRIP_ACTIONS = [
  "trip:read",
  "trip:edit-content",
  "trip:manage-members",
  "trip:delete",
] as const;
export type TripAction = (typeof TRIP_ACTIONS)[number];

const PERMISSIONS: Record<TripRole, readonly TripAction[]> = {
  owner: TRIP_ACTIONS,
  editor: ["trip:read", "trip:edit-content"],
  viewer: ["trip:read"],
};

export function canOnTrip(role: TripRole, action: TripAction): boolean {
  return PERMISSIONS[role].includes(action);
}
