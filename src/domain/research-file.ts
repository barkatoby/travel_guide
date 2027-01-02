import { z } from "zod";
import { isStorable } from "./text";
import { ACTIVITY_KINDS } from "./travel-modules";

/** Dateiformat der Recherche (Entwurf „Orte finden“, Version 1). */
export const RESEARCH_FORMAT = "travel-guide-research";
export const RESEARCH_CATEGORIES = [
  "sight",
  "nature",
  "accommodation",
  "camping",
  "activity",
  "food",
  "supply",
  "transport",
  "other",
] as const;

const MAX_BYTES = 1_000_000;
const MAX_PLACES = 200;

const text = (schema: z.ZodString) => schema.refine(isStorable);

/** Postgres kennt kein Jahr 0; weit entfernte Jahre sind Tippfehler. */
const date = z.iso.date().refine((d) => d >= "1900" && d < "2200");

const url = z
  .string()
  .refine(isStorable)
  .max(2000)
  .regex(/^https?:\/\/\S+$/, "Adresse mit http:// oder https://.");

export const entrySchema = z.object({
  id: z.string().nullable(),
  name: text(z.string().trim().min(1).max(300)),
  category: z.enum(RESEARCH_CATEGORIES),
  location: z
    .object({
      lat: z.number().min(-90).max(90),
      lon: z.number().min(-180).max(180),
      source_url: url,
    })
    .nullable(),
  country_code: z
    .string()
    .regex(/^[A-Z]{2}$/)
    .nullable(),
  summary: text(z.string().trim().min(1).max(1500)),
  researched_at: date,
  confidence: z.enum(["high", "medium", "low"]).optional(),
  /** Freistehplatz: Übernachten außerhalb von Camping- und Stellplätzen. */
  wild_spot: z.boolean().optional(),
  /** Claudes Einschätzung in Sternen, keine Bewertung eines Portals. */
  rating: z.number().int().min(1).max(5).optional(),
  activity: z
    .enum(
      Object.keys(ACTIVITY_KINDS) as [
        keyof typeof ACTIVITY_KINDS,
        ...(keyof typeof ACTIVITY_KINDS)[],
      ],
    )
    .optional(),
  sources: z
    .array(
      z.object({
        url,
        publisher: text(z.string().max(200)),
        retrieved_at: date,
        official: z.boolean(),
      }),
    )
    .min(1)
    .max(10),
});
export type ResearchEntry = z.output<typeof entrySchema>;

export interface Rejected {
  name: string;
  reason: string;
}

export function parseResearchFile(text: string): {
  entries: ResearchEntry[];
  invalid: Rejected[];
} {
  if (new TextEncoder().encode(text).length > MAX_BYTES) {
    throw new Error("Die Datei ist größer als 1 MB.");
  }
  let data: { format?: unknown; version?: unknown; places?: unknown };
  try {
    data = JSON.parse(text) ?? {};
  } catch {
    throw new Error("Das ist keine lesbare JSON-Datei.");
  }
  const { format, version, places } = data;
  if (format !== RESEARCH_FORMAT || version !== 1 || !Array.isArray(places)) {
    throw new Error("Die Datei hat nicht das Format einer Recherche.");
  }
  if (places.length > MAX_PLACES) {
    throw new Error(`Höchstens ${MAX_PLACES} Orte je Datei.`);
  }
  const entries: ResearchEntry[] = [];
  const invalid: Rejected[] = [];
  places.forEach((raw, i) => {
    const parsed = entrySchema.safeParse(raw);
    if (parsed.success) {
      entries.push(parsed.data);
      return;
    }
    const issue = parsed.error.issues[0];
    const name = (raw as { name?: unknown } | null)?.name;
    invalid.push({
      name: typeof name === "string" ? name.slice(0, 300) : `Eintrag ${i + 1}`,
      reason: `${issue.path.join(".") || "Eintrag"}: ungültig`,
    });
  });
  return { entries, invalid };
}
