import {
  Backpack,
  CalendarDays,
  Camera,
  ListChecks,
  MapPin,
  Mountain,
  NotebookPen,
  Ticket,
  Wallet,
  type LucideIcon,
} from "lucide-react";

/** Bereiche einer Reise, in der Reihenfolge der Auswahl. */
export const TRIP_AREAS = [
  { key: "plan", path: "/planung", label: "Tagesplan", icon: CalendarDays },
  { key: "places", path: "/orte", label: "Orte", icon: MapPin },
  {
    key: "sights",
    path: "/sehenswuerdigkeiten",
    label: "Sehenswürdigkeiten",
    icon: Camera,
  },
  { key: "budget", path: "/budget", label: "Budget", icon: Wallet },
  { key: "bookings", path: "/buchungen", label: "Buchungen", icon: Ticket },
  {
    key: "activities",
    path: "/aktivitaeten",
    label: "Aktivitäten",
    icon: Mountain,
  },
  { key: "packing", path: "/packliste", label: "Packliste", icon: Backpack },
  { key: "todo", path: "/offen", label: "Offen", icon: ListChecks },
  { key: "journal", path: "/journal", label: "Journal", icon: NotebookPen },
] as const satisfies readonly {
  key: string;
  path: string;
  label: string;
  icon: LucideIcon;
}[];

export type TripArea = (typeof TRIP_AREAS)[number]["key"];
