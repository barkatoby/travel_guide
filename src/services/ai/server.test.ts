import { createMcpHandler } from "@modelcontextprotocol/server";
import { describe, expect, it } from "vitest";
import type { Row } from "@/domain/plan-import";
import {
  createTravelServer,
  MAX_PENDING,
  type Proposal,
  type TravelData,
} from "./server";

const TRIP = "a0000000-0000-4000-8000-000000000001";
const trip: Row = {
  id: TRIP,
  name: "Testreise",
  status: "planning",
  start_date: "2031-05-01",
  end_date: "2031-05-01",
  currency: "EUR",
  country_codes: [],
  route_profile: "fast",
  version: 1,
};
const plan = (name: string) => ({
  format: "travel-guide-plan",
  version: 1,
  trip: { name },
  places: [],
  days: [{}],
});

function fake(role = "owner", pending = 0) {
  const saved: Proposal[] = [];
  const data: TravelData = {
    load: async () => ({
      snapshot: {
        trips: [trip],
        // Ein leerer Tag, damit ein gleicher Plan nichts ändert.
        trip_days: [
          { id: "d1", trip_id: TRIP, date: "2031-05-01", version: 1 },
        ],
        trip_places: [],
        places: [],
        sources: [],
        routes: [],
      },
      categories: [],
      roles: { [TRIP]: role },
    }),
    pending: async () => pending,
    save: async (p) => void saved.push(p),
  };
  return { data, saved };
}

async function rpc(data: TravelData, method: string, params: object) {
  const response = await createMcpHandler(() => createTravelServer(data)).fetch(
    new Request("http://app/api/mcp", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    }),
  );
  const text = await response.text();
  return JSON.parse(/^data: (.*)$/m.exec(text)?.[1] ?? text).result;
}
const call = async (data: TravelData, name: string, args: object) => {
  const result = await rpc(data, "tools/call", { name, arguments: args });
  return { error: !!result.isError, text: result.content[0].text as string };
};

describe("Werkzeuge des Connectors", () => {
  it("bietet genau drei Werkzeuge, keines zum Bestätigen", async () => {
    const { tools } = await rpc(fake().data, "tools/list", {});
    expect(tools.map((t: { name: string }) => t.name).sort()).toEqual([
      "get_trip",
      "list_trips",
      "propose_plan",
    ]);
  });

  it("liest Reisen", async () => {
    const { data } = fake("viewer");
    expect((await call(data, "list_trips", {})).text).toContain("viewer");
    const one = await call(data, "get_trip", { tripId: TRIP });
    expect(JSON.parse(one.text).plan.trip.name).toBe("Testreise");
  });

  it("legt nur einen Vorschlag ab", async () => {
    const { data, saved } = fake();
    const result = await call(data, "propose_plan", {
      tripId: TRIP,
      summary: "Neuer Name",
      plan: plan("Anderer Name"),
    });
    expect(result.error).toBe(false);
    expect(saved).toEqual([
      {
        tripId: TRIP,
        payload: {
          plan: plan("Anderer Name"),
          startDate: "2031-05-01",
          summary: "Neuer Name",
        },
      },
    ]);
  });

  it("nimmt eine neue Reise an", async () => {
    const { data, saved } = fake();
    await call(data, "propose_plan", {
      startDate: "2031-06-01",
      summary: "Neu",
      plan: plan("Neue Reise"),
    });
    expect(saved[0].tripId).toBeNull();
  });

  it("liest den Beginn aus dem Datum am Tag und prüft die Folge", async () => {
    const { data, saved } = fake();
    const dated = (...dates: string[]) => ({
      ...plan("Anderer Name"),
      days: dates.map((date) => ({ date, title: "Neu" })),
    });
    await call(data, "propose_plan", {
      tripId: TRIP,
      summary: "Tag 3",
      plan: dated("2031-05-03"),
    });
    expect(saved[0].payload.startDate).toBe("2031-05-03");
    const gap = await call(data, "propose_plan", {
      tripId: TRIP,
      summary: "Lücke",
      plan: dated("2031-05-01", "2031-05-03"),
    });
    expect(gap.text).toContain("2031-05-02");
    expect(saved).toHaveLength(1);
  });

  it.each([
    ["eine ungültige Datei", "owner", 0, { plan: { format: "x" } }, "Format"],
    [
      "eine fremde Reise",
      "owner",
      0,
      { tripId: "a0000000-0000-4000-8000-000000000009" },
      "nicht gefunden",
    ],
    ["Betrachter", "viewer", 0, {}, "nur lesen"],
    ["Unverändertes", "owner", 0, { plan: plan("Testreise") }, "ändert nichts"],
    ["zu viele offene", "owner", MAX_PENDING, {}, "warten schon"],
  ])("lehnt %s ab", async (_, role, pending, args, message) => {
    const { data, saved } = fake(role, pending);
    const result = await call(data, "propose_plan", {
      tripId: TRIP,
      summary: "x",
      plan: plan("Anderer Name"),
      ...args,
    });
    expect(result.error).toBe(true);
    expect(result.text).toContain(message);
    expect(saved).toEqual([]);
  });
});
