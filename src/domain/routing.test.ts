import { describe, expect, it } from "vitest";
import {
  alternativeId,
  dayDistances,
  decodePolyline6,
  routeKey,
  simplify,
  type ComputedRoute,
  isOffroad,
  dayTransfers,
  transferId,
  ROUTE_SOURCE,
} from "./routing";

const a = { lat: 60, lng: 10 };
const b = { lat: 61, lng: 10 };
const places = new Map([
  ["a", a],
  ["b", b],
  ["x", { lat: 70, lng: 20 }],
]);
const day = {
  id: "d1",
  date: "2031-01-01",
  start_place_id: "a",
  end_place_id: "b",
  overnight_place_id: "b",
};
const options = { avoidFerries: false, unpaved: false, vehicle: null };
const route: ComputedRoute = {
  id: "d1",
  path: [a, { lat: 60.5, lng: 10.5 }, b],
  distanceM: 150_000,
  durationS: 7200,
  hasFerry: true,
  source: "valhalla",
  inputKey: routeKey([a, b], options),
};

describe("dayDistances", () => {
  it("nimmt Straßenkilometer, wenn die Route passt", () => {
    const [d] = dayDistances([day], [], places, [route], null);
    expect(d).toMatchObject({ road: true, meters: 150_000, hasFerry: true });
    expect(d.waypoints).toEqual([a, b]);
  });

  it("fällt auf Luftlinie zurück, wenn sich das Fahrzeug ändert", () => {
    const vehicle = {
      vehicleId: "v",
      name: "Bus",
      height: 3,
      width: 2,
      topSpeed: null,
      consumption: null,
      tankL: null,
    };
    const [d] = dayDistances([day], [], places, [route], vehicle);
    expect(d.road).toBe(false);
    expect(Math.round(d.meters / 1000)).toBe(111);
    expect(d.path).toEqual([a, b, b]);
  });

  it("fällt zurück, wenn „Fähre vermeiden“ dazukommt", () => {
    const [d] = dayDistances(
      [{ ...day, avoid_ferries: true }],
      [],
      places,
      [route],
      null,
    );
    expect(d.road).toBe(false);
  });

  it("lässt verworfene Zwischenstopps aus", () => {
    const [d] = dayDistances(
      [day],
      [{ dayId: "d1", placeId: "x", status: "discarded" }],
      places,
      [route],
      null,
    );
    expect(d.road).toBe(true);
  });

  it("berechnet nichts bei nur einer Position", () => {
    const [d] = dayDistances(
      [
        {
          ...day,
          start_place_id: "a",
          end_place_id: "a",
          overnight_place_id: null,
        },
      ],
      [],
      places,
      [],
      null,
    );
    expect(d.key).toBeNull();
  });
});

describe("Schotter-Alternative", () => {
  const days = [{ ...day, id: "20000000-0000-0000-0000-000000000001" }];
  const main = { ...route, id: days[0].id, unpavedM: 1000 };
  const other = (unpavedM: number) => ({
    ...route,
    id: alternativeId(days[0].id),
    unpavedM,
    inputKey: routeKey([a, b], { ...options, unpaved: true }),
  });

  it("zeigt sie nur bei deutlich mehr Schotter", () => {
    const show = (unpavedM: number) =>
      dayDistances(days, [], places, [main, other(unpavedM)], null)[0];
    expect(show(9000).alternative?.unpavedM).toBe(9000);
    expect(show(2500).alternative).toBeNull();
    expect(show(2500).alternativeChecked).toBe(true);
  });

  it("nimmt nach der Wahl die gespeicherte Alternative", () => {
    const [d] = dayDistances(
      [{ ...days[0], use_unpaved: true }],
      [],
      places,
      [main, other(9000)],
      null,
    );
    expect(d).toMatchObject({ road: true, unpavedM: 9000 });
  });

  it("sucht keine, wenn Schotter schon gewählt ist", () => {
    const [d] = dayDistances(
      [{ ...days[0], use_unpaved: true }],
      [],
      places,
      [],
      null,
    );
    expect(d.alternativeKey).toBeNull();
  });

  it("leitet eine gültige, andere Kennung ab", () => {
    const id = alternativeId(days[0].id);
    expect(id).not.toBe(days[0].id);
    expect(id).toMatch(/^[0-9a-f]{8}-0000-0000-0000-000000000001$/);
  });
});

describe("isOffroad", () => {
  it("gilt nur für Straßenrouten ab 100 m unbefestigt", () => {
    expect(isOffroad({ road: true, unpavedM: 100 })).toBe(true);
    expect(isOffroad({ road: true, unpavedM: 99 })).toBe(false);
    expect(isOffroad({ road: true, unpavedM: null })).toBe(false);
    expect(isOffroad({ road: false, unpavedM: 5000 })).toBe(false);
  });
});

describe("Verlauf", () => {
  it("dekodiert Polyline6", () => {
    // Zwei Punkte: (38.5, -120.2) und (40.7, -120.95)
    expect(decodePolyline6("_izlhA~rlgdF_{geC~ywl@")).toEqual([
      { lat: 38.5, lng: -120.2 },
      { lat: 40.7, lng: -120.95 },
    ]);
  });

  it("entfernt Punkte, die kaum abweichen", () => {
    const line = [a, { lat: 60.5, lng: 10.00001 }, b];
    expect(simplify(line, 20)).toEqual([a, b]);
    const bend = [a, { lat: 60.5, lng: 10.1 }, b];
    expect(simplify(bend, 20)).toEqual(bend);
  });
});

describe("Überfahrten", () => {
  const coordinates = new Map([
    ["hafen", { lat: 0, lng: 0 }],
    ["ankunft", { lat: 0, lng: 2 }],
    ["steg", { lat: 0, lng: 0.01 }],
    ["ohne", null],
  ]);
  const leg = (dayId: string, fromId: string | null, toId: string | null) => ({
    dayId,
    fromId,
    toId,
  });
  const arrival = "0000000c-0000-4000-8000-000000000000";
  const legs = [
    leg("a", "steg", "hafen"),
    leg("b", null, null),
    leg(arrival, "ankunft", "ankunft"),
  ];

  it("reicht vom Ende eines Tages zum Start des nächsten", () => {
    const [transfer, ...rest] = dayTransfers(legs, coordinates, []);
    expect(rest).toEqual([]);
    expect(transfer).toMatchObject({ dayId: arrival, known: false });
    expect(transfer.path).toEqual(transfer.waypoints);
  });

  it("nimmt den gespeicherten Seeweg, solange die Orte gleich sind", () => {
    const [{ key }] = dayTransfers(legs, coordinates, []);
    const path = [
      { lat: 0, lng: 0 },
      { lat: 1, lng: 1 },
      { lat: 0, lng: 2 },
    ];
    const stored = {
      id: transferId(arrival),
      path,
      distanceM: 1,
      durationS: 0,
      hasFerry: true,
      source: ROUTE_SOURCE,
      inputKey: key,
    };
    expect(dayTransfers(legs, coordinates, [stored])[0]).toMatchObject({
      known: true,
      path,
    });
    expect(
      dayTransfers(legs, coordinates, [{ ...stored, inputKey: "alt" }])[0]
        .known,
    ).toBe(false);
  });

  it("lässt nahe Punkte und Orte ohne Lage weg", () => {
    expect(
      dayTransfers(
        [
          leg("a", "hafen", "hafen"),
          leg("b", "steg", "ohne"),
          leg("c", "ankunft", "hafen"),
        ],
        coordinates,
        [],
      ),
    ).toEqual([]);
  });
});
