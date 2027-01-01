import { describe, expect, it } from "vitest";
import {
  drivesOnLeft,
  rulesSource,
  trafficRules,
  TRAFFIC_RULES,
} from "./traffic-rules";

describe("Verkehrsregeln", () => {
  it("nennt je Land Tempo inner- und außerorts, Autobahn und Promille", () => {
    for (const [code, rules] of Object.entries(TRAFFIC_RULES)) {
      expect(code).toMatch(/^[A-Z]{2}$/);
      for (const value of [
        rules.urban,
        rules.rural,
        rules.motorway,
        rules.alcohol,
      ]) {
        expect(value, code).toBeTruthy();
      }
      expect(rulesSource(rules)).toMatch(/^https:\/\/www\.adac\.de\//);
    }
  });

  it("findet Länder unabhängig von der Schreibweise, Unbekanntes nicht", () => {
    expect(trafficRules("no")?.urban).toBe("50");
    expect(trafficRules("JP")).toBeUndefined();
    expect(trafficRules("constructor")).toBeUndefined();
  });

  it("kennt den Linksverkehr", () => {
    expect(drivesOnLeft("GB")).toBe(true);
    expect(drivesOnLeft("NO")).toBe(false);
  });
});
