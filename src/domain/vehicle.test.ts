import { describe, expect, it } from "vitest";
import { parseTripVehicle, tripVehicle, type VehicleSpec } from "./vehicle";

const car: VehicleSpec = {
  id: "v1",
  name: "Bus",
  height_m: 2.3,
  width_m: 1.9,
  length_m: 5,
  roof_height_m: 0.45,
  trailer_height_m: null,
  trailer_width_m: null,
  trailer_length_m: null,
  trailer_max_speed_kmh: null,
};

describe("tripVehicle", () => {
  it("rechnet Dachaufbau und Reserve auf die Höhe", () => {
    expect(tripVehicle(car)).toMatchObject({
      height: 2.85,
      width: 1.9,
      topSpeed: null,
    });
  });

  it("nimmt die größeren Maße des Anhängers und sein Höchsttempo", () => {
    expect(
      tripVehicle({ ...car, trailer_height_m: 3.1, trailer_width_m: 2.3 }),
    ).toMatchObject({ height: 3.2, width: 2.3, topSpeed: 80 });
  });

  it("verwirft unbrauchbare Kopien", () => {
    expect(parseTripVehicle(null)).toBeNull();
    expect(parseTripVehicle({})).toBeNull();
    expect(parseTripVehicle(tripVehicle(car))).toEqual(tripVehicle(car));
  });
});

describe("Verbrauch und Tank", () => {
  it("wandern in die Kopie an der Reise", () => {
    const copy = tripVehicle({
      ...car,
      consumption_l_100km: 10.2,
      tank_l: 89,
    });
    expect(parseTripVehicle(copy)).toMatchObject({
      consumption: 10.2,
      tankL: 89,
    });
  });

  it("nimmt die Tankgröße vom Modell, auch bei alten Einträgen", () => {
    const defender = { ...car, model: "defender-110-d300" };
    expect(tripVehicle(defender).tankL).toBe(89);
    expect(tripVehicle({ ...defender, tank_l: 50 }).tankL).toBe(89);
    expect(tripVehicle({ ...car, tank_l: 50 }).tankL).toBe(50);
  });

  it("fehlen bei alten Kopien", () => {
    expect(
      parseTripVehicle({ vehicleId: "v1", height: 2, width: 2 }),
    ).toMatchObject({ consumption: null, tankL: null });
  });
});
