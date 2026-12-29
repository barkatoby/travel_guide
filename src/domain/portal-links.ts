import type { Coordinates } from "./places";

/** Links zur Suche beim Portal. Bewertungen holt die App nicht (ADR 0012). */
export function portalLinks(
  place: { name: string; coordinates: Coordinates | null },
  categoryKey: string | null,
): { label: string; url: string }[] {
  const name = encodeURIComponent(place.name);
  const at = place.coordinates
    ? encodeURIComponent(` ${place.coordinates.lat},${place.coordinates.lng}`)
    : "";
  const links = [
    {
      label: "Google Maps",
      url: `https://www.google.com/maps/search/?api=1&query=${name}${at}`,
    },
  ];
  if (categoryKey === "camping" || categoryKey === "accommodation") {
    links.push({
      label: "Booking",
      url: `https://www.booking.com/searchresults.html?ss=${name}`,
    });
  }
  if (["sight", "nature", "activity"].includes(categoryKey ?? "")) {
    links.push({
      label: "GetYourGuide",
      url: `https://www.getyourguide.com/s/?q=${name}`,
    });
  }
  return links;
}
