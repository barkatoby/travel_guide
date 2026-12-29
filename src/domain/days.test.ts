import { describe, expect, it } from "vitest";
import {
  emptyDay,
  insertDay,
  mergeWithNext,
  splitDay,
  swapDays,
  type DayContent,
} from "./days";

const day = (values: Partial<DayContent>) => ({ ...emptyDay(), ...values });
const days = [
  day({ title: "A", stops: ["1", "2"], end_place_id: "z" }),
  day({ title: "B", stops: ["3"], notes: "b" }),
];
const titles = (list: DayContent[]) => list.map((d) => d.title);

describe("Reisetage umstellen", () => {
  it("tauscht Nachbarn und bleibt an den Rändern stehen", () => {
    expect(titles(swapDays(days, 0, 1))).toEqual(["B", "A"]);
    expect(swapDays(days, 0, -1)).toBe(days);
  });

  it("schiebt beim Einfügen alles nach hinten", () => {
    expect(titles(insertDay(days, 1))).toEqual(["A", null, "B"]);
  });

  it("teilt an einem Stopp und gibt Ziel an den zweiten Teil", () => {
    const [first, second, third] = splitDay(days, 0, 1);
    expect(first).toMatchObject({ stops: ["1"], end_place_id: null });
    expect(second).toMatchObject({ stops: ["2"], end_place_id: "z" });
    expect(third.title).toBe("B");
    expect(splitDay(days, 0, 0)).toBe(days);
  });

  it("nimmt Fähren- und Schotterwahl mit dem Inhalt mit", () => {
    const chosen = [
      day({ stops: ["1", "2"], avoid_ferries: true, use_unpaved: true }),
    ];
    expect(insertDay(chosen, 0)[1]).toMatchObject({ avoid_ferries: true });
    expect(splitDay(chosen, 0, 1)[1]).toMatchObject({
      avoid_ferries: true,
      use_unpaved: true,
    });
  });

  it("führt zwei Tage zusammen", () => {
    expect(mergeWithNext(days, 0)).toEqual([
      day({
        title: "A / B",
        notes: "b",
        end_place_id: "z",
        stops: ["1", "2", "3"],
      }),
    ]);
    expect(mergeWithNext(days, 1)).toBe(days);
  });
});
