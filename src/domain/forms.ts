import { z } from "zod";
import { EXPENSE_CATEGORIES, type ExpenseCategory } from "./budget";
import { parseCoordinates } from "./places";
import {
  ACTIVITY_KINDS,
  BOOKING_KINDS,
  BOOKING_STATUS,
  STAY_KINDS,
} from "./travel-modules";
import type { BudgetPlan } from "./budget-plan";
import { vehicleModel } from "./vehicle-models";

/** Prüfung der Formulareingaben. Die Datenbank prüft zusätzlich selbst. */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Höchstens ${max} Zeichen.`)
    .transform((value) => value || null);

const requiredText = (max: number) =>
  z
    .string()
    .trim()
    .min(1, "Bitte ausfüllen.")
    .max(max, `Höchstens ${max} Zeichen.`);

const optionalDate = z
  .union([z.literal(""), z.iso.date()], "Bitte ein gültiges Datum wählen.")
  .transform((value) => value || null);

const optionalId = z
  .union([z.literal(""), z.guid()])
  .transform((value) => value || null);

/**
 * Freiwilliger Link. „campingplatz.de“ wird zu https ergänzt; andere Schemata
 * wie `javascript:` werden abgelehnt, weil der Link angetippt wird.
 */
const webLink = z
  .string()
  .trim()
  .optional()
  .transform((value) => {
    if (!value) return null;
    return /^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`;
  })
  .refine(
    (value) =>
      value === null ||
      (value.length <= 2000 && /^https?:\/\/[^\s/]+\.[^\s]+$/i.test(value)),
    "Internetadresse, etwa https://beispiel.de.",
  );

const currency = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{3}$/, "Währung als drei Buchstaben, etwa EUR.");

const countryCodes = z
  .string()
  .toUpperCase()
  .transform((value) => value.split(/[\s,;]+/).filter(Boolean))
  .pipe(
    z.array(
      z.string().regex(/^[A-Z]{2}$/, "Länder als Kürzel mit zwei Buchstaben."),
    ),
  );

export const tripSchema = z
  .object({
    name: requiredText(200),
    description: optionalText(5000),
    start_date: optionalDate,
    end_date: optionalDate,
    travel_type: optionalText(100),
    budget: z
      .string()
      .trim()
      .transform((value) => value.replace(",", "."))
      .pipe(
        z.union(
          [
            z.literal("").transform(() => null),
            z
              .string()
              .regex(/^\d{1,12}(\.\d{1,2})?$/)
              .transform(Number),
          ],
          "Betrag ohne Tausenderpunkte, etwa 1500 oder 1500,50.",
        ),
      ),
    currency,
    country_codes: countryCodes,
    regions: z
      .string()
      .default("")
      .transform((value) => {
        const names = value.split(/[,;\n]+/).map((name) => name.trim());
        // Gleiche Namen zählen einmal, unabhängig von der Schreibweise.
        return [
          ...new Map(
            names.filter(Boolean).map((n) => [n.toLowerCase(), n]),
          ).values(),
        ];
      })
      .pipe(z.array(z.string().max(100, "Höchstens 100 Zeichen je Region."))),
  })
  .refine((t) => !t.start_date || !t.end_date || t.end_date >= t.start_date, {
    path: ["end_date"],
    message: "Das Ende liegt vor dem Beginn.",
  });
export type TripInput = z.output<typeof tripSchema>;

export const duplicateSchema = z.object({
  name: requiredText(200),
  start_date: optionalDate,
});
export type DuplicateInput = z.output<typeof duplicateSchema>;

export const placeSchema = z.object({
  name: requiredText(300),
  description: optionalText(5000),
  category_id: optionalId,
  coordinates: z
    .string()
    .trim()
    .refine(
      (value) => value === "" || parseCoordinates(value) !== null,
      "Breite und Länge in Dezimalgrad, etwa 47.3769, 8.5417.",
    )
    .transform((value) => parseCoordinates(value)),
  address: optionalText(500),
  country_code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^([A-Z]{2})?$/, "Kürzel mit zwei Buchstaben.")
    .transform((value) => value || null),
  region: optionalText(200),
  website: z
    .string()
    .trim()
    .max(500)
    .regex(/^(https?:\/\/\S+)?$/, "Adresse mit http:// oder https://."),
  phone: z.string().trim().max(50),
  price_info: optionalText(500),
  opening_hours: optionalText(500),
  season: optionalText(500),
  verification_status: z.enum(["unverified", "researched", "verified"]),
});
export type PlaceInput = z.output<typeof placeSchema>;

export const sourceSchema = z.object({
  url: z
    .string()
    .trim()
    .regex(/^https?:\/\/\S+$/, "Adresse mit http:// oder https://."),
  publisher: optionalText(200),
  retrieved_at: z.iso.date("Bitte das Abrufdatum wählen."),
  is_official: z
    .string()
    .optional()
    .transform((value) => value === "on"),
});
export type SourceInput = z.output<typeof sourceSchema>;

export const personalSchema = z.object({
  note: optionalText(5000),
  is_favorite: z
    .string()
    .optional()
    .transform((value) => value === "on"),
  rating: z
    .enum(["", "1", "2", "3", "4", "5"])
    .transform((v) => Number(v) || null),
});
export type PersonalInput = z.output<typeof personalSchema>;

export const daySchema = z.object({
  title: optionalText(200),
  start_place_id: optionalId,
  end_place_id: optionalId,
  overnight_place_id: optionalId,
  rain_place_id: optionalId,
  notes: optionalText(5000),
});
export type DayInput = z.output<typeof daySchema>;

export const rearrangeSchema = z.object({
  change: z.string().regex(/^(earlier|later|insert|merge|split:\d+)$/),
});

export const newDaySchema = z.object({
  date: z.iso.date("Bitte ein Datum wählen."),
});

export const inviteSchema = z.object({
  role: z.enum(["editor", "viewer"]),
  email: z
    .union([z.literal(""), z.email("Keine gültige E-Mail-Adresse.")])
    .transform((value) => value || null),
  days: z.enum(["1", "7", "30"]).transform(Number),
});
export type InviteInput = z.output<typeof inviteSchema>;

export const credentialsSchema = z.object({
  email: z.email("Keine gültige E-Mail-Adresse."),
  password: z.string().min(8, "Mindestens 8 Zeichen.").max(72),
  display_name: z.string().trim().max(100).optional(),
});

export const profileSchema = z.object({
  display_name: requiredText(100),
  default_currency: currency,
});
export type ProfileInput = z.output<typeof profileSchema>;

const decimal = (digits: number, message: string) =>
  z
    .string()
    .trim()
    .transform((value) => value.replace(",", "."))
    .pipe(
      z
        .string()
        .regex(new RegExp(`^\\d{1,9}(\\.\\d{1,${digits}})?$`), message)
        .transform(Number),
    );

export const expenseSchema = z.object({
  category: z.enum(
    Object.keys(EXPENSE_CATEGORIES) as [ExpenseCategory, ...ExpenseCategory[]],
  ),
  amount: decimal(2, "Betrag ohne Tausenderpunkte, etwa 12,50."),
  currency,
  exchange_rate: z.union([
    z.literal("").transform(() => null),
    decimal(8, "Kurs als Zahl, etwa 1,05.").refine(
      (value) => value > 0,
      "Der Kurs muss größer als null sein.",
    ),
  ]),
  spent_on: z.iso.date("Bitte das Datum wählen."),
  description: optionalText(500),
  paid_by: optionalId,
  visibility: z.enum(["shared", "private"]),
  booking_id: optionalId.optional(),
});

/** Ausgabe samt Aufteilung; `split` füllt das Formular aus seinem Zustand. */
export const expenseFormSchema = expenseSchema.extend({
  split: z.string(),
});
export type ExpenseInput = z.output<typeof expenseSchema>;

export const repaymentSchema = expenseSchema.pick({
  amount: true,
  currency: true,
  exchange_rate: true,
  spent_on: true,
});

const planAmount = z.union([
  z.literal("").transform(() => undefined),
  decimal(2, "Betrag ohne Tausenderpunkte, etwa 250."),
]);

/** Ein Feld je Kategorie; leer heißt nicht geplant, alles leer ergibt null. */
export const budgetPlanSchema = z
  .object(
    Object.fromEntries(
      Object.keys(EXPENSE_CATEGORIES).map((key) => [key, planAmount]),
    ) as Record<ExpenseCategory, typeof planAmount>,
  )
  .transform((plan) => {
    const set = Object.entries(plan).filter(([, v]) => v !== undefined);
    return set.length ? (Object.fromEntries(set) as BudgetPlan) : null;
  });

export const journalSchema = z.object({
  body: requiredText(20000),
  date: z.iso.date("Bitte das Datum wählen."),
  time: z.string().regex(/^\d{2}:\d{2}$/, "Bitte die Uhrzeit wählen."),
  trip_day_id: optionalId,
  place_id: optionalId,
  coordinates: z
    .string()
    .trim()
    .refine(
      (value) => value === "" || parseCoordinates(value) !== null,
      "Breite und Länge in Dezimalgrad, etwa 47.3769, 8.5417.",
    )
    .transform((value) => parseCoordinates(value)),
  visibility: z.enum(["shared", "private"]),
});
export type JournalInput = z.output<typeof journalSchema>;

const optionalDateTime = z
  .union([z.literal(""), z.iso.datetime({ local: true })])
  .transform((value) => (value ? new Date(value).toISOString() : null));

const optionalNumber = (message: string) =>
  z
    .string()
    .trim()
    .transform((value) => value.replace(",", "."))
    .pipe(
      z.union(
        [
          z.literal("").transform(() => null),
          z
            .string()
            .regex(/^\d{1,6}(\.\d{1,2})?$/)
            .transform(Number),
        ],
        message,
      ),
    );

const keys = <T extends string>(list: Record<T, string>) =>
  z.enum(Object.keys(list) as [T, ...T[]]);

const endsAfterStart = (v: {
  starts_at: string | null;
  ends_at: string | null;
}) => !v.starts_at || !v.ends_at || v.ends_at >= v.starts_at;
const endError = {
  path: ["ends_at"],
  message: "Das Ende liegt vor dem Beginn.",
};

export const activitySchema = z
  .object({
    title: requiredText(200),
    kind: keys(ACTIVITY_KINDS),
    trip_day_id: optionalId,
    place_id: optionalId,
    starts_at: optionalDateTime,
    ends_at: optionalDateTime,
    difficulty: optionalText(50),
    difficulty_scale: optionalText(50),
    start_point: optionalText(200),
    end_point: optionalText(200),
    season: optionalText(200),
    safety_notes: optionalText(2000),
  })
  .refine(endsAfterStart, endError);
export type ActivityInput = z.output<typeof activitySchema>;

export const bookingSchema = z
  .object({
    title: requiredText(200),
    kind: keys(BOOKING_KINDS),
    status: keys(BOOKING_STATUS),
    trip_day_id: optionalId,
    place_id: optionalId,
    starts_at: optionalDateTime,
    ends_at: optionalDateTime,
    price: optionalNumber("Betrag ohne Tausenderpunkte, etwa 89,50."),
    currency,
    reference: optionalText(100),
    url: webLink,
  })
  .refine(endsAfterStart, endError);
export type BookingInput = z.output<typeof bookingSchema>;

const yesNo = z
  .enum(["", "yes", "no"])
  .transform((v) => (v === "" ? undefined : v === "yes"));
const positive = optionalNumber("Zahl, etwa 3,2.").refine(
  (v) => v === null || v > 0,
  "Größer als null.",
);

export const staySchema = z.object({
  kind: keys(STAY_KINDS),
  power: yesNo,
  water: yesNo,
  sanitary: yesNo,
  disposal: yesNo,
  wifi: yesNo,
  access_notes: optionalText(1000),
  max_height_m: positive,
  max_length_m: positive,
  max_weight_kg: optionalNumber("Ganze Zahl in Kilogramm.").refine(
    (v) => v === null || (Number.isInteger(v) && v > 0),
    "Ganze Zahl in Kilogramm.",
  ),
  reservation_info: optionalText(1000),
  season: optionalText(500),
});
export type StayInput = z.output<typeof staySchema>;

export type FieldErrors = Record<string, string>;

export function parseForm<S extends z.ZodType>(
  schema: S,
  values: Record<string, unknown>,
): { data: z.output<S>; errors: null } | { data: null; errors: FieldErrors } {
  const result = schema.safeParse(values);
  if (result.success) return { data: result.data, errors: null };
  const errors: FieldErrors = {};
  for (const issue of result.error.issues) {
    errors[String(issue.path[0] ?? "form")] ??= issue.message;
  }
  return { data: null, errors };
}

/** Maß in Metern mit Komma oder Punkt; leer ergibt null. */
const measure = (min: number, max: number) => {
  const message = `Zahl zwischen ${min.toLocaleString("de-DE")} und ${max.toLocaleString("de-DE")}, etwa 2,35.`;
  return optionalNumber(message).refine(
    (v) => v === null || (v >= min && v <= max),
    message,
  );
};
const required = (min: number, max: number) =>
  measure(min, max)
    .refine((v) => v !== null, "Bitte ausfüllen.")
    .transform((v) => v!);

/** Reifendruck in bar; das Feld darf fehlen. */
const pressure = z.preprocess((value) => value ?? "", measure(0.5, 6));

export const vehicleSchema = z.object({
  name: requiredText(100),
  height_m: required(0.5, 6),
  width_m: required(0.5, 4),
  length_m: measure(1, 30),
  roof_height_m: measure(0, 3).transform((v) => v ?? 0),
  trailer_height_m: measure(0.3, 6),
  trailer_width_m: measure(0.3, 4),
  trailer_length_m: measure(0.5, 30),
  trailer_max_speed_kmh: measure(20, 130).transform((v) =>
    v === null ? null : Math.round(v),
  ),
  model: z
    .string()
    .optional()
    .transform((v) => v || null)
    .refine((v) => v === null || vehicleModel(v), "Unbekanntes Modell."),
  tyre_size: z.preprocess((value) => value ?? "", optionalText(40)),
  tyre_front_bar: pressure,
  tyre_rear_bar: pressure,
  consumption_l_100km: z.preprocess((value) => value ?? "", measure(1, 60)),
  tank_l: z.preprocess((value) => value ?? "", measure(5, 500)),
});
export type VehicleInput = z.output<typeof vehicleSchema>;
