import { describe, expect, it } from "vitest";
import { swipeStep } from "./swipe";

describe("swipeStep", () => {
  it("blättert beim Wischen nach links vor, nach rechts zurück", () => {
    expect(swipeStep(-80, 10)).toBe(1);
    expect(swipeStep(80, -10)).toBe(-1);
  });

  it("ignoriert kurze Bewegungen und senkrechtes Scrollen", () => {
    expect(swipeStep(-40, 0)).toBe(0);
    expect(swipeStep(-80, 70)).toBe(0);
    expect(swipeStep(0, -300)).toBe(0);
  });
});
