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

const utc = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00:00Z`);

export const formatDate = (iso: string) => date.format(utc(iso));
export const formatDay = (iso: string) => weekday.format(utc(iso));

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
export const formatNumber = (value: number) => value.toLocaleString("de-DE");

export const formatMeters = (meters: number) =>
  `${meters.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} m`;
