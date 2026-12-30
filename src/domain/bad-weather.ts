/** Wann eine Vorhersage eine Alternative für drinnen nahelegt (ADR 0016). */
import type { DayWeather } from "./weather";

export const RAIN_MM = 5;
export const GUSTS_MS = 17;
const THUNDERSTORM = [95, 96, 99];

/** Gründe in Worten; leer bei brauchbarem Wetter. */
export function badWeather(day: DayWeather): string[] {
  return [
    (day.precipitationMm ?? 0) >= RAIN_MM &&
      `${Math.round(day.precipitationMm!)} mm Niederschlag`,
    THUNDERSTORM.includes(day.code ?? -1) && "Gewitter",
    (day.gustsMs ?? 0) >= GUSTS_MS &&
      `Böen bis ${Math.round(day.gustsMs!)} m/s`,
  ].filter((reason): reason is string => !!reason);
}
