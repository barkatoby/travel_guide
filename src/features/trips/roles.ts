import type { TripRole } from "@/domain/trip-permissions";

export const ROLE_LABELS: Record<TripRole, string> = {
  owner: "Owner",
  editor: "Editor",
  viewer: "Viewer",
};
