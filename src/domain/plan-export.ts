/**
 * Eine Reise im Importformat (docs/IMPORTFORMAT.md), damit Claude den Stand
 * kennt und denselben Aufbau geändert zurückschicken kann. Unverändert
 * importiert ergibt er keine Änderung.
 */
import { readBudgetPlan } from "./budget-plan";
import { PLAN_FORMAT } from "./plan-file";
import type { Row, Snapshot } from "./plan-import";
import { pointToCoordinates } from "./places";
import { isRouteProfile } from "./route-profile";
import { addDays } from "./trips";

/** Mehr Tage nimmt das Format nicht. */
const MAX_DAYS = 100;

export interface PlanExport {
  /** Datum des ersten Tages in `plan.days`. */
  startDate: string | null;
  plan: Record<string, unknown>;
}

const live = (rows: Row[]) => rows.filter((r) => !r.deleted_at);
const text = (v: unknown) => (typeof v === "string" && v ? v : null);
/** Leere Angaben fehlen ganz. */
const compact = (o: Record<string, unknown>) =>
  Object.fromEntries(
    Object.entries(o).filter(
      ([, v]) =>
        v !== null && v !== undefined && !(Array.isArray(v) && !v.length),
    ),
  );

const confidence = (value: unknown) =>
  typeof value !== "number"
    ? null
    : value >= 70
      ? "high"
      : value >= 40
        ? "medium"
        : "low";

export function exportPlan(
  snapshot: Snapshot,
  tripId: string,
  categories: { id: string; key: string }[],
): PlanExport | null {
  const trip = live(snapshot.trips).find((t) => t.id === tripId);
  if (!trip) return null;

  const links = live(snapshot.trip_places).filter((l) => l.trip_id === tripId);
  const linked = new Set(links.map((l) => l.place_id as string));
  const sources = live(snapshot.sources);
  const places = live(snapshot.places)
    .filter((p) => linked.has(p.id))
    .map((p) => {
      const own = sources.filter((s) => s.place_id === p.id);
      const about = (field: string) =>
        own.filter((s) =>
          (s.supported_fields as string[] | null)?.includes(field),
        );
      const at = pointToCoordinates(p.location);
      const proof = at && text(about("location")[0]?.url);
      const summary = text(p.research_summary);
      const researched = text(p.researched_at)?.slice(0, 10) ?? null;
      const evidence = about("research_summary").slice(0, 10);
      // Das Format verlangt zu einer Einschätzung Datum und Quelle.
      const sourced = !!summary && !!researched && evidence.length > 0;
      return compact({
        ref: p.id,
        id: p.id,
        name: p.name,
        category: categories.find((c) => c.id === p.category_id)?.key,
        country_code: p.country_code,
        location: proof
          ? { lat: at.lat, lon: at.lng, source_url: proof }
          : null,
        // Nur zur Ansicht: Lage ohne belegte Quelle.
        coordinates: at && !proof ? { lat: at.lat, lon: at.lng } : null,
        summary: sourced ? summary : null,
        note: sourced ? null : summary,
        researched_at: sourced ? researched : null,
        confidence: sourced ? confidence(p.confidence) : null,
        rating: sourced ? p.research_rating : null,
        activity: p.activity_kind,
        wild_spot: p.wild_spot ? true : null,
        sources: sourced
          ? evidence.map((s) => ({
              url: s.url,
              publisher: text(s.publisher) ?? "",
              retrieved_at: String(s.retrieved_at).slice(0, 10),
              official: !!s.is_official,
            }))
          : [],
      });
    });
  const known = new Set(places.map((p) => p.id));
  const ref = (id: unknown) => (known.has(id) ? (id as string) : null);

  const days = live(snapshot.trip_days)
    .filter((d) => d.trip_id === tripId && text(d.date))
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const startDate =
    text(days[0]?.date) ?? (text(trip.start_date) as string | null);

  const entry = (date: string) => {
    const day = days.find((d) => d.date === date);
    if (!day) return { date };
    const stops = links
      .filter(
        (l) => l.trip_day_id === day.id && l.planning_status !== "discarded",
      )
      .sort(
        (a, b) =>
          (a.position as number) - (b.position as number) ||
          String(a.created_at).localeCompare(String(b.created_at)),
      )
      .flatMap((l) => ref(l.place_id) ?? []);
    const route = compact({
      profile: isRouteProfile(day.route_profile) ? day.route_profile : null,
      avoid_ferries: day.avoid_ferries ? true : null,
      use_unpaved: day.use_unpaved ? true : null,
    });
    return compact({
      date,
      title: text(day.title),
      notes: text(day.notes),
      start: ref(day.start_place_id),
      stops,
      end: ref(day.end_place_id),
      overnight: ref(day.overnight_place_id),
      rain_alternative: ref(day.rain_place_id),
      route: Object.keys(route).length ? route : null,
    });
  };
  const dates: string[] = [];
  if (startDate) {
    const last = text(days.at(-1)?.date) ?? startDate;
    for (
      let date = startDate;
      date <= last && dates.length < MAX_DAYS;
      date = addDays(date, 1)
    ) {
      dates.push(date);
    }
  }

  const budget = readBudgetPlan(trip.budget_plan);
  return {
    startDate,
    plan: {
      format: PLAN_FORMAT,
      version: 1,
      trip: compact({
        name: trip.name,
        description: text(trip.description),
        start_date: startDate,
        currency: trip.currency,
        country_codes: trip.country_codes,
        route_profile: trip.route_profile,
        budget_plan: Object.keys(budget).length ? budget : null,
      }),
      places,
      days: dates.map(entry),
    },
  };
}
