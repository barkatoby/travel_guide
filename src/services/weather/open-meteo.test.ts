import { describe, expect, it } from "vitest";
import { forecastUrl, parseForecast } from "./open-meteo";

const daily = {
  time: ["2031-05-01"],
  weather_code: [61],
  temperature_2m_min: [3.4],
  temperature_2m_max: [11.6],
  precipitation_sum: [2.5],
  uv_index_max: [null],
  wind_gusts_10m_max: [11],
  wind_speed_10m_max: [5],
};

describe("Open-Meteo", () => {
  it("fragt alle Orte gemeinsam und nur grob gerundet ab", () => {
    const url = new URL(
      forecastUrl([
        { lat: 47.12345, lng: 8.98765 },
        { lat: -33.5, lng: -70 },
      ]),
    );
    expect(url.searchParams.get("latitude")).toBe("47.12,-33.5");
    expect(url.searchParams.get("longitude")).toBe("8.99,-70");
    expect(url.searchParams.get("timezone")).toBe("auto");
    expect(url.searchParams.get("wind_speed_unit")).toBe("ms");
  });

  it("liest einen Ort und eine Liste von Orten", () => {
    const [[first]] = parseForecast({ daily });
    expect(first).toMatchObject({
      date: "2031-05-01",
      code: 61,
      maxC: 11.6,
      uvIndex: null,
    });
    expect(parseForecast([{ daily }, { daily }])).toHaveLength(2);
  });

  it("lehnt eine unerwartete Antwort ab", () => {
    expect(() => parseForecast({ error: true })).toThrow();
  });
});
