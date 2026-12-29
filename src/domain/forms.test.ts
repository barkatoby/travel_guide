import { describe, expect, it } from "vitest";
import { parseForm, placeSchema, tripSchema } from "./forms";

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
