import { describe, expect, it } from "vitest";
import { canOnTrip, TRIP_ACTIONS, TRIP_ROLES } from "./trip-permissions";

describe("canOnTrip", () => {
  it("erlaubt dem Owner alle Aktionen", () => {
    for (const action of TRIP_ACTIONS) {
      expect(canOnTrip("owner", action)).toBe(true);
    }
  });

  it("lässt Editoren Inhalte ändern, aber weder Rollen vergeben noch löschen", () => {
    expect(canOnTrip("editor", "trip:edit-content")).toBe(true);
    expect(canOnTrip("editor", "trip:manage-members")).toBe(false);
    expect(canOnTrip("editor", "trip:delete")).toBe(false);
  });

  it("beschränkt Viewer auf das Lesen", () => {
    const allowed = TRIP_ACTIONS.filter((a) => canOnTrip("viewer", a));
    expect(allowed).toEqual(["trip:read"]);
  });

  it("gibt jeder Rolle Leserechte", () => {
    for (const role of TRIP_ROLES) {
      expect(canOnTrip(role, "trip:read")).toBe(true);
    }
  });
});
