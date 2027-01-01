import { describe, expect, it } from "vitest";
import { backTarget, menuEntry, parentPath, visit } from "./navigation";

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

describe("Untere Leiste", () => {
  it("markiert den passenden Knopf", () => {
    expect(menuEntry("/")).toBe("/");
    expect(menuEntry("/reisen/a/planung")).toBe("/planung");
    expect(menuEntry("/reisen/a/orte")).toBe("/reise-orte");
    expect(menuEntry("/orte/b")).toBe("/reise-orte");
    expect(menuEntry("/reisen/a/budget")).toBe("/mehr");
    expect(menuEntry("/einstellungen")).toBe("/mehr");
    expect(menuEntry("/heute")).toBe("/heute");
  });

  it("merkt sich Weiterleitungen nicht", () => {
    expect(visit(["/"], "/planung")).toEqual(["/"]);
  });
});
