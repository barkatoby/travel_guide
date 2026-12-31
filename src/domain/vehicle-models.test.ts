import { describe, expect, it } from "vitest";
import { parseForm, vehicleSchema } from "./forms";
import { VEHICLE_MODELS, vehicleModel } from "./vehicle-models";

const input = {
  name: "Defender",
  height_m: "1,97",
  width_m: "2,11",
  length_m: "5,02",
  roof_height_m: "",
  trailer_height_m: "",
  trailer_width_m: "",
  trailer_length_m: "",
  trailer_max_speed_kmh: "",
  model: "defender-110-d300",
  tyre_size: " 255/65 R19 ",
  tyre_front_bar: "2,3",
  tyre_rear_bar: "",
};

describe("Fahrzeugmodelle", () => {
  it("kennt nur bekannte Schlüssel", () => {
    expect(vehicleModel("defender-110-d300")?.label).toContain("Defender 110");
    expect(vehicleModel("unbekannt")).toBeNull();
    expect(vehicleModel(null)).toBeNull();
  });

  it("liefert Maße, die das Formular annimmt", () => {
    for (const model of VEHICLE_MODELS) {
      const values = Object.fromEntries(
        Object.entries(model.dimensions).map(([k, v]) => [k, String(v)]),
      );
      expect(
        parseForm(vehicleSchema, { ...input, ...values }).errors,
      ).toBeNull();
    }
  });

  it("übernimmt Modell, Reifen und Druck", () => {
    expect(parseForm(vehicleSchema, input).data).toMatchObject({
      model: "defender-110-d300",
      tyre_size: "255/65 R19",
      tyre_front_bar: 2.3,
      tyre_rear_bar: null,
    });
  });

  it("wertet ein leeres Modell als eigenes Fahrzeug", () => {
    expect(
      parseForm(vehicleSchema, { ...input, model: "" }).data?.model,
    ).toBeNull();
  });

  it("lehnt unbekannte Modelle und unsinnigen Druck ab", () => {
    expect(
      parseForm(vehicleSchema, { ...input, model: "x" }).errors,
    ).toHaveProperty("model");
    expect(
      parseForm(vehicleSchema, { ...input, tyre_front_bar: "33" }).errors,
    ).toHaveProperty("tyre_front_bar");
  });
});
