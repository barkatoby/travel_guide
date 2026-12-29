import type { PlanningStatus, VerificationStatus } from "@/domain/places";

export interface PlaceFilter {
  text: string;
  categoryId: string;
  verification: VerificationStatus | "";
  planning: PlanningStatus | "";
  favoritesOnly: boolean;
}

export const EMPTY_FILTER: PlaceFilter = {
  text: "",
  categoryId: "",
  verification: "",
  planning: "",
  favoritesOnly: false,
};

interface Filterable {
  name: string;
  description: string | null;
  address: string | null;
  category_id: string | null;
  verification_status: VerificationStatus;
  personal: { is_favorite: boolean } | null;
  trips: { tripId: string; planningStatus: PlanningStatus }[];
}

/** Der Planungsstatus gilt je Reise; ohne Reise zählt jede Zuordnung. */
export function filterPlaces<T extends Filterable>(
  places: T[],
  filter: PlaceFilter,
  tripId?: string,
): T[] {
  const needle = filter.text.trim().toLocaleLowerCase("de");
  return places.filter((place) => {
    const links = tripId
      ? place.trips.filter((t) => t.tripId === tripId)
      : place.trips;
    if (tripId && links.length === 0) return false;
    if (filter.categoryId && place.category_id !== filter.categoryId) {
      return false;
    }
    if (
      filter.verification &&
      place.verification_status !== filter.verification
    ) {
      return false;
    }
    if (
      filter.planning &&
      !links.some((l) => l.planningStatus === filter.planning)
    ) {
      return false;
    }
    if (filter.favoritesOnly && !place.personal?.is_favorite) return false;
    return (
      !needle ||
      [place.name, place.description, place.address].some((value) =>
        value?.toLocaleLowerCase("de").includes(needle),
      )
    );
  });
}
