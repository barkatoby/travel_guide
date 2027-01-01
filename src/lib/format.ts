const date = new Intl.DateTimeFormat("de-DE", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const weekday = new Intl.DateTimeFormat("de-DE", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});

const shortDay = new Intl.DateTimeFormat("de-DE", {
  weekday: "short",
  day: "2-digit",
  month: "2-digit",
  timeZone: "UTC",
});

const utc = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00:00Z`);

export const formatDate = (iso: string) => date.format(utc(iso));
export const formatDay = (iso: string) => weekday.format(utc(iso));
export const formatShortDay = (iso: string) => shortDay.format(utc(iso));

export function formatRange(start: string | null, end: string | null) {
  if (start && end) return `${formatDate(start)} bis ${formatDate(end)}`;
  if (start) return `ab ${formatDate(start)}`;
  if (end) return `bis ${formatDate(end)}`;
  return "Noch ohne Termin";
}

export const formatMoney = (amount: number, currency: string) =>
  new Intl.NumberFormat("de-DE", { style: "currency", currency }).format(
    amount,
  );

const dateTime = new Intl.DateTimeFormat("de-DE", {
  dateStyle: "medium",
  timeStyle: "short",
});
/** In der Zeitzone des Geräts. */
export const formatDateTime = (iso: string) => dateTime.format(new Date(iso));
const time = new Intl.DateTimeFormat("de-DE", {
  hour: "2-digit",
  minute: "2-digit",
});
export const formatTime = (iso: string) => time.format(new Date(iso));

export const formatNumber = (value: number) => value.toLocaleString("de-DE");

export const formatMeters = (meters: number) =>
  `${meters.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} m`;

/** Betrag in Euro, das Original in Klammern. Ohne Kurs bleibt das Original. */
export function formatInEuro(
  amount: number,
  currency: string,
  rate: number | null,
  approximate = false,
) {
  if (currency === "EUR" || rate === null) {
    return formatMoney(amount, currency);
  }
  const euro = formatMoney(Math.round(amount * rate * 100) / 100, "EUR");
  return `${approximate ? "ca. " : ""}${euro} (${formatMoney(amount, currency)})`;
}

/** Deutscher Ländername zum ISO-Kürzel. */
export function countryName(code: string) {
  try {
    return new Intl.DisplayNames(["de"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}
