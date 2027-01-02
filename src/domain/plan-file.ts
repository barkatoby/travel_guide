/** Dateiformat für Reisen und Routen aus Claude (docs/IMPORTFORMAT.md). */
import { z } from "zod";
import { EXPENSE_CATEGORIES, type ExpenseCategory } from "./budget";
import { entrySchema } from "./research-file";
import { ROUTE_PROFILES } from "./route-profile";
import { MAX_WAYPOINTS } from "./routing";
import { isStorable } from "./text";

export const PLAN_FORMAT = "travel-guide-plan";
export const PLAN_MAX_BYTES = 1_000_000;
const MAX_PLACES = 200;
const MAX_DAYS = 100;

const storableText = (max: number) =>
  z.string().trim().max(max).refine(isStorable, "enthält ungültige Zeichen");
const optional = (max: number) =>
  storableText(max)
    .nullish()
    .transform((v) => v || null);
const date = z.iso.date().refine((d) => d >= "1900" && d < "2200");
const ref = z.string().min(1).max(100);
const optionalRef = ref.nullish().transform((v) => v ?? null);

const { shape } = entrySchema;

const placeSchema = z
  .object({
    ref,
    id: z
      .uuid()
      .nullish()
      .transform((v) => v ?? null),
    name: shape.name,
    category: shape.category.default("other"),
    location: shape.location.optional().transform((v) => v ?? null),
    country_code: shape.country_code.optional().transform((v) => v ?? null),
    summary: shape.summary.nullish().transform((v) => v ?? null),
    researched_at: date.nullish().transform((v) => v ?? null),
    confidence: shape.confidence,
    rating: shape.rating,
    activity: shape.activity,
    wild_spot: shape.wild_spot,
    sources: shape.sources.element.array().max(10).default([]),
  })
  .refine((p) => !p.rating || p.summary, {
    message: "Sterne brauchen eine Einschätzung mit Datum und Quelle.",
    path: ["rating"],
  })
  .refine((p) => !p.summary || (p.researched_at && p.sources.length > 0), {
    message: "Eine Einschätzung braucht Datum und Quelle.",
    path: ["summary"],
  });

const daySchema = z.object({
  title: optional(200),
  notes: optional(5000),
  start: optionalRef,
  stops: z.array(ref).default([]),
  end: optionalRef,
  overnight: optionalRef,
  rain_alternative: optionalRef,
  route: z
    .object({
      profile: z.enum(ROUTE_PROFILES).nullish(),
      avoid_ferries: z.boolean().optional(),
      use_unpaved: z.boolean().optional(),
    })
    .nullish()
    .transform((v) => v ?? null),
});

const budgetPlan = z.partialRecord(
  z.enum(Object.keys(EXPENSE_CATEGORIES) as ExpenseCategory[]),
  z.number().min(0).max(1_000_000),
);

export const planFileSchema = z.object({
  format: z.literal(PLAN_FORMAT),
  version: z.literal(1),
  trip: z.object({
    name: storableText(200).pipe(z.string().min(1)),
    description: optional(5000),
    start_date: date.nullish().transform((v) => v ?? null),
    currency: z
      .string()
      .regex(/^[A-Z]{3}$/)
      .optional(),
    country_codes: z
      .array(z.string().regex(/^[A-Z]{2}$/))
      .max(50)
      .default([]),
    route_profile: z.enum(ROUTE_PROFILES).optional(),
    /** Euro für alle Personen und die ganze Reise. */
    budget_plan: budgetPlan.optional(),
  }),
  places: z.array(placeSchema).max(MAX_PLACES).default([]),
  days: z.array(daySchema).min(1).max(MAX_DAYS),
});

export type PlanFile = z.output<typeof planFileSchema>;
export type PlanPlace = PlanFile["places"][number];
export type PlanDayEntry = PlanFile["days"][number];

/** Fehler, die erst aus dem Zusammenhang der Datei folgen. */
function crossCheck({ places, days }: PlanFile): string[] {
  const problems: string[] = [];
  const known = new Set<string>();
  for (const place of places) {
    if (known.has(place.ref)) problems.push(`ref „${place.ref}“ ist doppelt.`);
    known.add(place.ref);
  }
  const stopDay = new Map<string, number>();
  let last: string | null = null;
  days.forEach((day, i) => {
    const n = i + 1;
    const used = [
      day.start,
      ...day.stops,
      day.end,
      day.overnight,
      day.rain_alternative,
    ].filter((r): r is string => !!r);
    for (const r of new Set(used)) {
      if (!known.has(r)) problems.push(`Tag ${n}: unbekannte ref „${r}“.`);
    }
    for (const stop of day.stops) {
      if (stopDay.has(stop)) {
        problems.push(
          `„${stop}“ ist Zwischenstopp an Tag ${stopDay.get(stop)} und Tag ${n}; erlaubt ist ein Mal.`,
        );
      }
      stopDay.set(stop, n);
    }
    const stations = [
      day.start ?? last,
      ...day.stops,
      day.end,
      day.overnight,
    ].filter((r): r is string => !!r);
    const count = stations.filter((r, k) => r !== stations[k - 1]).length;
    if (count > MAX_WAYPOINTS) {
      problems.push(
        `Tag ${n} hat ${count} Stationen, möglich sind ${MAX_WAYPOINTS}.`,
      );
    }
    last = stations.at(-1) ?? last;
  });
  return problems;
}

export function parsePlanFile(content: string): PlanFile {
  if (new TextEncoder().encode(content).length > PLAN_MAX_BYTES) {
    throw new Error("Die Datei ist größer als 1 MB.");
  }
  let data: unknown;
  try {
    data = JSON.parse(content);
  } catch {
    throw new Error("Das ist keine lesbare JSON-Datei.");
  }
  const head = data as { format?: unknown; version?: unknown } | null;
  if (head?.format !== PLAN_FORMAT || head?.version !== 1) {
    throw new Error("Die Datei hat nicht das Format eines Reiseplans.");
  }
  const parsed = planFileSchema.safeParse(data);
  const problems = parsed.success
    ? crossCheck(parsed.data)
    : parsed.error.issues.map((i) => `${i.path.join(".")}: ungültig`);
  if (!parsed.success || problems.length > 0) {
    throw new Error(problems.slice(0, 5).join(" "));
  }
  return parsed.data;
}
