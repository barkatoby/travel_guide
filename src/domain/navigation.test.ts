import { describe, expect, it } from "vitest";
import { backTarget, parentPath, visit } from "./navigation";

describe("Zurück-Knopf", () => {
  it("führt zur zuvor besuchten Seite", () => {
    const stack = visit(visit(visit([], "/"), "/orte"), "/orte/a");
    expect(backTarget(stack, "/orte/a")).toBe("/orte");
  });

  it("zählt Neuladen nicht und baut beim Rückweg wieder ab", () => {
    let stack = visit(visit(visit([], "/"), "/orte"), "/orte");
    expect(stack).toEqual(["/", "/orte"]);
    stack = visit(stack, "/");
    expect(stack).toEqual(["/"]);
  });

  it("geht ohne Vorgeschichte eine Ebene höher", () => {
    expect(backTarget(["/reisen/a/budget"], "/reisen/a/budget")).toBe(
      "/reisen/a",
    );
    expect(parentPath("/reisen/a")).toBe("/reisen");
    expect(parentPath("/orte/a")).toBe("/orte");
    expect(parentPath("/fahrzeug")).toBe("/einstellungen");
    expect(parentPath("/karte?reise=a")).toBe("/");
    expect(parentPath("/reisen")).toBe("/");
  });
});
