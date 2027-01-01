import { describe, expect, it } from "vitest";
import {
  parseForm,
  placeSchema,
  tripSchema,
  vehicleSchema,
  budgetPlanSchema,
  bookingSchema,
} from "./forms";

const trip = {
  name: " Sommer ",
  description: "",
  start_date: "",
  end_date: "",
  travel_type: "",
  budget: "",
  currency: "eur",
  country_codes: "ch, at",
};

describe("Reiseformular", () => {
  it("bereinigt Eingaben", () => {
    expect(parseForm(tripSchema, trip).data).toMatchObject({
      name: "Sommer",
      description: null,
      start_date: null,
      budget: null,
      currency: "EUR",
      country_codes: ["CH", "AT"],
    });
  });

  it("versteht ein Komma im Betrag", () => {
    expect(
      parseForm(tripSchema, { ...trip, budget: "12,50" }).data?.budget,
    ).toBe(12.5);
  });

  it.each([
    [{ name: "  " }, "name"],
    [{ budget: "1.500,00" }, "budget"],
    [{ budget: "-1" }, "budget"],
    [{ country_codes: "Schweiz" }, "country_codes"],
    [{ start_date: "2030-06-02", end_date: "2030-06-01" }, "end_date"],
  ])("meldet %j am Feld %s", (change, field) => {
    expect(parseForm(tripSchema, { ...trip, ...change }).errors).toHaveProperty(
      field,
    );
  });
});

describe("Ortsformular", () => {
  it("weist Adressen ohne http ab", () => {
    const result = parseForm(placeSchema, {
      name: "x",
      description: "",
      category_id: "",
      coordinates: "",
      address: "",
      country_code: "",
      region: "",
      website: "javascript:alert(1)",
      phone: "",
      price_info: "",
      opening_hours: "",
      season: "",
      verification_status: "unverified",
    });
    expect(result.errors).toEqual({
      website: "Adresse mit http:// oder https://.",
    });
  });
});

describe("vehicleSchema", () => {
  const empty = {
    name: "Bus",
    height_m: "2,35",
    width_m: "1.9",
    length_m: "",
    roof_height_m: "",
    trailer_height_m: "",
    trailer_width_m: "",
    trailer_length_m: "",
    trailer_max_speed_kmh: "",
  };

  it("liest Komma und Punkt und füllt den Dachaufbau mit 0", () => {
    expect(parseForm(vehicleSchema, empty).data).toMatchObject({
      height_m: 2.35,
      width_m: 1.9,
      roof_height_m: 0,
      trailer_height_m: null,
    });
  });

  it("verlangt die Höhe und prüft Grenzen", () => {
    expect(
      parseForm(vehicleSchema, { ...empty, height_m: "" }).errors?.height_m,
    ).toBeDefined();
    expect(
      parseForm(vehicleSchema, { ...empty, width_m: "9" }).errors?.width_m,
    ).toBeDefined();
  });
});

describe("budgetPlanSchema", () => {
  const empty = Object.fromEntries(
    "fuel ferry toll camping accommodation food activity other"
      .split(" ")
      .map((key) => [key, ""]),
  );

  it("nimmt nur ausgefüllte Kategorien", () => {
    expect(budgetPlanSchema.parse({ ...empty, fuel: "400,50" })).toEqual({
      fuel: 400.5,
    });
    expect(budgetPlanSchema.parse(empty)).toBeNull();
    expect(budgetPlanSchema.safeParse({ ...empty, fuel: "-1" }).success).toBe(
      false,
    );
  });
});

describe("Link einer Buchung", () => {
  const url = (value: string) =>
    bookingSchema.shape.url.safeParse(value) as {
      success: boolean;
      data?: string | null;
    };

  it("nimmt http und https und ergänzt ein fehlendes https", () => {
    expect(url("http://beispiel.de/a?b=1").data).toBe(
      "http://beispiel.de/a?b=1",
    );
    expect(url(" beispiel.de/platz ").data).toBe("https://beispiel.de/platz");
    expect(url("").data).toBeNull();
  });

  it("lehnt andere Schemata und Text ab", () => {
    for (const value of [
      "javascript:alert(1)",
      "data:text/html,x",
      "ftp://beispiel.de",
      "nur text",
      "https://",
    ]) {
      expect(url(value).success, value).toBe(false);
    }
  });
});
