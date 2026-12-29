import { describe, expect, it } from "vitest";
import { portalLinks } from "./portal-links";

const place = { name: "Ort A & B", coordinates: { lat: 50, lng: 10 } };
const labels = (key: string | null) =>
  portalLinks(place, key).map((link) => link.label);

describe("Links zu Portalen", () => {
  it("wählt die Portale nach Kategorie", () => {
    expect(labels("camping")).toEqual(["Google Maps", "Booking"]);
    expect(labels("accommodation")).toEqual(["Google Maps", "Booking"]);
    expect(labels("nature")).toEqual(["Google Maps", "GetYourGuide"]);
    expect(labels("food")).toEqual(["Google Maps"]);
    expect(labels(null)).toEqual(["Google Maps"]);
  });

  it("gibt Google Name und Lage, den anderen den Namen", () => {
    const [google, booking] = portalLinks(place, "camping");
    expect(google.url).toBe(
      "https://www.google.com/maps/search/?api=1&query=Ort%20A%20%26%20B%2050%2C10",
    );
    expect(booking.url).toBe(
      "https://www.booking.com/searchresults.html?ss=Ort%20A%20%26%20B",
    );
  });

  it("kommt ohne Lage aus", () => {
    const [google] = portalLinks({ ...place, coordinates: null }, "camping");
    expect(google.url).toContain("query=Ort%20A%20%26%20B");
  });
});
