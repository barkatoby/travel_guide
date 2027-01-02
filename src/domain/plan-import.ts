/**
 * Plant den Import eines Reiseplans: Was ist neu, was würde Vorhandenes
 * ändern, und welche Vorgänge folgen aus der Zustimmung. Ohne Datenbankzugriff.
 */
import { ACTIVITY_KINDS, label } from "./travel-modules";
import { EXPENSE_CATEGORIES } from "./budget";
import { plannedTotal, readBudgetPlan, type BudgetPlan } from "./budget-plan";
import { findSame } from "./discovery";
import type { PlanDayEntry, PlanFile, PlanPlace } from "./plan-file";
import { coordinatesToEwkt, pointToCoordinates } from "./places";
import { PROFILE_LABELS, isRouteProfile } from "./route-profile";
import { addDays } from "./trips";

export type Row = Record<string, unknown> & { id: string };

/** Sichtbarer Stand, wie ihn `pull_changes` liefert. */
export interface Snapshot {
  trips: Row[];
  trip_days: Row[];
  trip_places: Row[];
  places: Row[];
  sources: Row[];
  routes: Row[];
}

export interface PlanItem {
  key: string;
  kind: "new" | "change";
  label: string;
  before: string | null;
  after: string;
  /** Abgeschlossen: nie vorausgewählt. */
  completed: boolean;
  /** Stand, dem zugestimmt wird. */
  stamp: string;
}

export interface Op {
  id: string;
  table: string;
  record_id: string;
  action: "insert" | "update";
  fields: Record<string, unknown>;
  base_version: number | null;
}

export interface NewTrip {
  id: string;
  name: string;
  description: string | null;
  currency: string;
  country_codes: string[];
  start_date: string;
  end_date: string;
}

export interface ImportOptions {
  /** Null legt eine neue Reise an. */
  tripId: string | null;
  /** Datum des ersten Tages der Datei. */
  startDate: string;
  today: string;
  categories: { id: string; key: string }[];
  /** Schlüssel und Stempel; null ist die Vorauswahl. */
  approved: Record<string, string> | null;
  newId: () => string;
  newTripId?: string;
}

/** Die Vorschau, der zugestimmt wurde, gilt nicht mehr. */
export class StaleError extends Error {}

export const preselected = (item: PlanItem) =>
  item.kind === "new" && !item.completed;

const CONFIDENCE = { high: 80, medium: 50, low: 20 };
const RESEARCH_FIELD = "research_summary";

const DAY_FIELDS = [
  ["title", "title", "Titel"],
  ["notes", "notes", "Notizen"],
  ["start", "start_place_id", "Start"],
  ["end", "end_place_id", "Ziel"],
  ["overnight", "overnight_place_id", "Übernachtung"],
  ["rain", "rain_place_id", "Bei schlechtem Wetter"],
] as const;

function stamp(...parts: unknown[]): string {
  let value = 2166136261;
  const text = JSON.stringify(parts);
  for (let i = 0; i < text.length; i++) {
    value = Math.imul(value ^ text.charCodeAt(i), 16777619) >>> 0;
  }
  return value.toString(16);
}

const live = (rows: Row[]) => rows.filter((r) => !r.deleted_at);
const empty = (v: unknown) =>
  v === null || v === undefined || v === "" || (Array.isArray(v) && !v.length);
const str = (v: unknown) => (empty(v) ? null : String(v));

const euro = (amount: number) =>
  `${amount.toLocaleString("de-DE", { maximumFractionDigits: 2 })} €`;
const budgetText = (plan: BudgetPlan) =>
  [
    ...Object.entries(EXPENSE_CATEGORIES).flatMap(([key, label]) => {
      const amount = plan[key as keyof BudgetPlan];
      return amount === undefined ? [] : [`${label} ${euro(amount)}`];
    }),
    `zusammen ${euro(plannedTotal(null, plan)!)}`,
  ].join(", ");

const routeText = (r: Record<string, unknown>) =>
  [
    isRouteProfile(r.route_profile)
      ? PROFILE_LABELS[r.route_profile]
      : "Wie die Reise",
    r.avoid_ferries ? "ohne Fähren" : "Fähren erlaubt",
    r.use_unpaved ? "mit Schotter" : "ohne Schotterwahl",
  ].join(", ");

export function buildImport(
  file: PlanFile,
  snapshot: Snapshot,
  options: ImportOptions,
): {
  items: PlanItem[];
  problems: string[];
  newTrip: NewTrip | null;
  ops: Op[];
} {
  const { tripId, startDate, today, approved, newId } = options;
  const items: PlanItem[] = [];
  const problems: string[] = [];

  /** Nimmt einen Eintrag auf und sagt, ob ihm zugestimmt ist. */
  const offer = (
    item: Omit<PlanItem, "stamp">,
    ...version: unknown[]
  ): boolean => {
    const full = {
      ...item,
      stamp: stamp(item.before, item.after, item.completed, ...version),
    };
    items.push(full);
    if (!approved) return preselected(full);
    if (!(full.key in approved)) return false;
    if (approved[full.key] !== full.stamp) {
      throw new StaleError("Der Stand hat sich seit der Vorschau geändert.");
    }
    return true;
  };

  // Je Ablauf eine Phase, damit die Reihenfolge der Vorgänge stimmt.
  const phases = {
    trip: [] as Op[],
    places: [] as Op[],
    links: [] as Op[],
    sources: [] as Op[],
    days: [] as Op[],
    assign: [] as Op[],
  };
  const insert = (
    phase: keyof typeof phases,
    table: string,
    id: string,
    fields: Record<string, unknown>,
  ) =>
    phases[phase].push({
      id: newId(),
      table,
      record_id: id,
      action: "insert",
      fields,
      base_version: null,
    });
  /** Je Datensatz ein Vorgang, sonst passt die Version nicht mehr. */
  const update = (
    phase: keyof typeof phases,
    table: string,
    id: string,
    version: unknown,
    fields: Record<string, unknown>,
  ) => {
    const known = phases[phase].find(
      (op) => op.record_id === id && op.action === "update",
    );
    if (known) Object.assign(known.fields, fields);
    else {
      phases[phase].push({
        id: newId(),
        table,
        record_id: id,
        action: "update",
        fields,
        base_version: version as number,
      });
    }
  };

  const trip = tripId
    ? live(snapshot.trips).find((t) => t.id === tripId)!
    : null;
  const id = trip?.id ?? options.newTripId ?? newId();
  const tripDone = ["completed", "archived"].includes(trip?.status as string);
  const dates = file.days.map((_, i) => addDays(startDate, i));
  const lastDate = dates.at(-1)!;

  // Reise und Zeitraum --------------------------------------------------
  let newTrip: NewTrip | null = null;
  let inRange = (date: string) => !!date;
  if (!trip) {
    const { name, description, currency, country_codes } = file.trip;
    newTrip = {
      id,
      name,
      description,
      currency: currency ?? "EUR",
      country_codes,
      start_date: startDate,
      end_date: lastDate,
    };
    if (file.trip.route_profile) {
      update("trip", "trips", id, 1, {
        route_profile: file.trip.route_profile,
      });
    }
  } else {
    const fields = [
      ["name", "Name der Reise", file.trip.name],
      ["description", "Beschreibung", file.trip.description],
      ["currency", "Währung", file.trip.currency],
      ["country_codes", "Länder", file.trip.country_codes],
      ["route_profile", "Routenwahl der Reise", file.trip.route_profile],
    ] as const;
    for (const [field, label, value] of fields) {
      const before = str(trip[field]);
      const after = str(value);
      if (!after || after === before) continue;
      const item = {
        key: `trip:${field}`,
        kind: before ? ("change" as const) : ("new" as const),
        label,
        before,
        after,
        completed: tripDone,
      };
      if (offer(item, trip.version)) {
        update("trip", "trips", id, trip.version, { [field]: value });
      }
    }
    const from = str(trip.start_date);
    const to = str(trip.end_date) ?? from;
    const start = from && from < startDate ? from : startDate;
    const end = to && to > lastDate ? to : lastDate;
    if (start !== from || end !== to) {
      const item = {
        key: "trip:period",
        kind: from || to ? ("change" as const) : ("new" as const),
        label: "Zeitraum der Reise",
        before: from || to ? `${from ?? "offen"} bis ${to ?? "offen"}` : null,
        after: `${start} bis ${end}`,
        completed: tripDone,
      };
      if (offer(item, trip.version)) {
        update("trip", "trips", id, trip.version, {
          start_date: start,
          end_date: end,
        });
      } else if (from || to) {
        inRange = (date) => date >= (from ?? to!) && date <= to!;
      }
    }
  }

  // Budget ----------------------------------------------------------------
  const planned = readBudgetPlan(file.trip.budget_plan);
  if (Object.keys(planned).length > 0) {
    const current = readBudgetPlan(trip?.budget_plan);
    // Was die Datei nicht nennt, bleibt.
    const next = { ...current, ...planned };
    const before = Object.keys(current).length
      ? budgetText(current)
      : empty(trip?.budget)
        ? null
        : `Gesamtbudget ${euro(Number(trip!.budget))}`;
    const after = budgetText(next);
    const item = {
      key: "trip:budget_plan",
      kind: before ? ("change" as const) : ("new" as const),
      label: "Geplantes Budget",
      before,
      after,
      completed: tripDone,
    };
    if (before !== after && offer(item, trip?.version)) {
      update("trip", "trips", id, trip?.version ?? 1, { budget_plan: next });
    }
  }

  // Orte ------------------------------------------------------------------
  const places = new Map(live(snapshot.places).map((p) => [p.id, p]));
  const links = live(snapshot.trip_places).filter(
    (l) => trip && l.trip_id === id,
  );
  const linkOf = new Map(links.map((l) => [l.place_id as string, l]));
  const inTrip = links.flatMap((l) => {
    const place = places.get(l.place_id as string);
    return place
      ? [
          {
            id: place.id,
            name: place.name as string,
            coordinates: pointToCoordinates(place.location),
          },
        ]
      : [];
  });
  const category = (key: string) =>
    options.categories.find((c) => c.key === key)?.id ?? null;
  const coordinates = (place: PlanPlace) =>
    place.location && { lat: place.location.lat, lng: place.location.lon };

  /** ref der Datei → Ort; null, wenn er nicht übernommen wird. */
  const resolved = new Map<string, string | null>();
  /** Name eines Ortes für Vorher und Nachher. */
  const names = new Map<string, string>(
    [...places.values()].map((p) => [p.id, p.name as string]),
  );
  const refNames = new Map(file.places.map((p) => [p.ref, p.name]));
  const added: {
    id: string | null;
    name: string;
    coordinates: null | ReturnType<typeof coordinates>;
  }[] = [];

  const source = (
    placeId: string,
    url: string,
    publisher: string,
    retrievedAt: string,
    official: boolean,
    field: string,
  ) =>
    insert("sources", "sources", newId(), {
      place_id: placeId,
      url,
      publisher: publisher || null,
      retrieved_at: retrievedAt,
      supported_fields: [field],
      is_official: official,
    });
  const researchSources = (placeId: string, place: PlanPlace) => {
    for (const s of place.sources) {
      source(
        placeId,
        s.url,
        s.publisher,
        s.retrieved_at,
        s.official,
        RESEARCH_FIELD,
      );
    }
  };
  const research = (place: PlanPlace) => ({
    research_summary: place.summary,
    researched_at: place.researched_at,
    confidence: place.confidence ? CONFIDENCE[place.confidence] : null,
    research_rating: place.rating ?? null,
  });
  const locationSource = (placeId: string, place: PlanPlace) =>
    source(
      placeId,
      place.location!.source_url,
      "",
      place.researched_at ?? today,
      false,
      "location",
    );

  const matched = new Set<string>();
  for (const place of file.places) {
    const candidate = { name: place.name, coordinates: coordinates(place) };
    const match = place.id
      ? inTrip.find((p) => p.id === place.id)
      : findSame(candidate, inTrip);
    if (place.id && !match) {
      problems.push(`${place.name}: Kein Ort dieser Reise.`);
      resolved.set(place.ref, null);
      continue;
    }
    if (match && matched.has(match.id)) {
      resolved.set(place.ref, match.id);
      problems.push(`${place.name}: doppelt in der Datei, der erste gilt.`);
      continue;
    }
    if (match) {
      matched.add(match.id);
      resolved.set(place.ref, match.id);
      const current = places.get(match.id)!;
      const completed =
        tripDone || linkOf.get(match.id)!.planning_status === "visited";
      const fields: Record<string, unknown> = {};
      const item = (
        suffix: string,
        label: string,
        before: string | null,
        after: string,
      ) =>
        offer(
          {
            key: `place:${place.ref}:${suffix}`,
            kind: before ? "change" : "new",
            label: `${current.name}: ${label}`,
            before,
            after,
            completed,
          },
          match.id,
          current.version,
        );
      const before = str(current[RESEARCH_FIELD]);
      const stars = (n: unknown) =>
        typeof n === "number" ? `, ${n} von 5 Sternen` : "";
      const rated =
        place.rating !== undefined && place.rating !== current.research_rating;
      if (
        place.summary &&
        (place.summary !== before || rated) &&
        item(
          "research",
          "Einschätzung",
          before && before + stars(current.research_rating),
          place.summary + stars(place.rating),
        )
      ) {
        Object.assign(fields, research(place), {
          verification_status:
            current.verification_status === "verified"
              ? "verified"
              : "researched",
        });
        for (const old of live(snapshot.sources)) {
          if (
            old.place_id === match.id &&
            (old.supported_fields as string[] | null)?.includes(RESEARCH_FIELD)
          ) {
            update("sources", "sources", old.id, old.version, {
              deleted_at: new Date().toISOString(),
            });
          }
        }
        researchSources(match.id, place);
      }
      const at = coordinates(place);
      if (
        at &&
        !match.coordinates &&
        item("location", "Lage", null, `${at.lat}, ${at.lng}`)
      ) {
        fields.location = coordinatesToEwkt(at);
        locationSource(match.id, place);
      }
      if (
        place.country_code &&
        !current.country_code &&
        item("country", "Land", null, place.country_code)
      ) {
        fields.country_code = place.country_code;
      }
      if (
        place.activity &&
        place.activity !== current.activity_kind &&
        item(
          "activity",
          "Art der Aktivität",
          str(current.activity_kind) &&
            label(ACTIVITY_KINDS, str(current.activity_kind)!),
          label(ACTIVITY_KINDS, place.activity),
        )
      ) {
        fields.activity_kind = place.activity;
      }
      if (
        place.wild_spot &&
        !current.wild_spot &&
        item("wild_spot", "Freistehplatz", null, "ja")
      ) {
        fields.wild_spot = true;
      }
      if (Object.keys(fields).length) {
        update("places", "places", match.id, current.version, fields);
      }
      continue;
    }
    const twin = candidate.coordinates
      ? findSame(
          candidate,
          added.filter((a) => a.coordinates),
        )
      : null;
    if (twin) {
      resolved.set(place.ref, twin.id);
      problems.push(`${place.name}: doppelt in der Datei, der erste gilt.`);
      continue;
    }
    const wanted = offer({
      key: `place:${place.ref}`,
      kind: "new",
      label: `Ort: ${place.name}`,
      before: null,
      after: place.summary ?? (place.location ? "mit Lage" : "ohne Lage"),
      completed: tripDone,
    });
    const placeId = wanted ? newId() : null;
    resolved.set(place.ref, placeId);
    added.push({
      id: placeId,
      ...candidate,
      coordinates: candidate.coordinates,
    });
    if (!placeId) continue;
    names.set(placeId, place.name);
    const at = coordinates(place);
    insert("places", "places", placeId, {
      name: place.name,
      category_id: category(place.category),
      country_code: place.country_code,
      location: at && coordinatesToEwkt(at),
      verification_status: place.summary ? "researched" : "unverified",
      ...(place.summary ? research(place) : {}),
      ...(place.activity && { activity_kind: place.activity }),
      ...(place.wild_spot && { wild_spot: true }),
    });
    insert("links", "trip_places", newId(), {
      trip_id: id,
      place_id: placeId,
    });
    researchSources(placeId, place);
    if (place.location) locationSource(placeId, place);
  }

  // Tage ----------------------------------------------------------------
  const days = live(snapshot.trip_days).filter((d) => trip && d.trip_id === id);
  const driven = new Set(
    live(snapshot.routes)
      .filter((r) => r.kind === "actual")
      .map((r) => r.trip_day_id),
  );
  const isDone = (date: string, dayId?: string) =>
    !!trip && (tripDone || date < today || (!!dayId && driven.has(dayId)));
  const stopsOf = (dayId: string) =>
    links
      .filter(
        (l) => l.trip_day_id === dayId && l.planning_status !== "discarded",
      )
      .sort(
        (a, b) =>
          (a.position as number) - (b.position as number) ||
          String(a.created_at).localeCompare(String(b.created_at)),
      );
  /** Zwischenstopps: neue Verknüpfungen stehen noch nicht in `links`. */
  const assign = (placeId: string, dayId: string | null, position: number) => {
    const link = linkOf.get(placeId);
    if (link) {
      update("assign", "trip_places", link.id, link.version, {
        trip_day_id: dayId,
        position,
      });
      return;
    }
    const created = phases.links.find((op) => op.fields.place_id === placeId);
    if (created) {
      update("assign", "trip_places", created.record_id, 1, {
        trip_day_id: dayId,
        position,
      });
    }
  };
  const skipped = (ref: string, date: string) =>
    problems.push(
      `${refNames.get(ref)}: schon an einem anderen Tag, fehlt am ${date}.`,
    );
  /** Orte, die durch die neue Liste ihren Tag verlieren könnten. */
  const released = new Set<string>();
  const placed = new Set<string>();

  const unique = (ids: (string | null)[]) => [
    ...new Set(ids.filter((v): v is string => !!v)),
  ];
  const dayValue = (entry: PlanDayEntry, field: string) => {
    if (field === "title") return entry.title;
    if (field === "notes") return entry.notes;
    const ref =
      field === "rain"
        ? entry.rain_alternative
        : entry[field as "start" | "end" | "overnight"];
    return ref;
  };
  const routeFields = (entry: PlanDayEntry) => {
    const route = entry.route;
    return {
      ...(route?.profile ? { route_profile: route.profile } : {}),
      ...(route?.avoid_ferries === undefined
        ? {}
        : { avoid_ferries: route.avoid_ferries }),
      ...(route?.use_unpaved === undefined
        ? {}
        : { use_unpaved: route.use_unpaved }),
    };
  };
  const isText = (field: string) => field === "title" || field === "notes";

  file.days.forEach((entry, index) => {
    const date = dates[index];
    const day = days.find((d) => d.date === date);
    const completed = isDone(date, day?.id);
    const nameList = (refs: string[]) =>
      refs.map((r) => refNames.get(r)!).join(", ");

    if (!day) {
      // Ein leerer Tag im Zeitraum der Reise steht dort schon.
      const blank =
        !entry.stops.length &&
        !entry.route &&
        DAY_FIELDS.every(([field]) => !dayValue(entry, field));
      const from = str(trip?.start_date);
      const to = str(trip?.end_date) ?? from;
      if (blank && from && date >= from && date <= to!) return;
      const summary = [
        entry.title,
        entry.start && `Start ${nameList([entry.start])}`,
        entry.stops.length && `über ${nameList(entry.stops)}`,
        entry.end && `Ziel ${nameList([entry.end])}`,
        entry.overnight && `Übernachtung ${nameList([entry.overnight])}`,
      ]
        .filter(Boolean)
        .join(", ");
      const wanted = offer(
        {
          key: `day:${date}`,
          kind: "new",
          label: `Tag ${date}`,
          before: null,
          after: summary || "leerer Tag",
          completed,
        },
        entry,
      );
      const refused = refusedMoves(entry, null, date, completed);
      if (!inRange(date)) {
        problems.push(`${date}: außerhalb des Zeitraums der Reise.`);
        return;
      }
      if (!wanted) return;
      const dayId = newId();
      const fields: Record<string, unknown> = {
        trip_id: id,
        date,
        ...routeFields(entry),
      };
      for (const [field, column] of DAY_FIELDS) {
        const value = dayValue(entry, field);
        if (!value) continue;
        fields[column] = isText(field) ? value : (resolved.get(value) ?? null);
      }
      insert("days", "trip_days", dayId, fields);
      entry.stops.forEach((ref) => {
        const placeId = resolved.get(ref);
        if (!placeId) return;
        if (placed.has(placeId)) return void skipped(ref, date);
        if (refused.has(ref)) return;
        placed.add(placeId);
        assign(placeId, dayId, placed.size);
      });
      return;
    }

    const current = stopsOf(day.id);
    const filled =
      DAY_FIELDS.some(([, column]) => !empty(day[column])) ||
      current.length > 0;
    const usable = inRange(date);
    if (!usable) problems.push(`${date}: außerhalb des Zeitraums der Reise.`);
    const offerDay = (
      field: string,
      label: string,
      before: string | null,
      after: string,
      isFilled: boolean,
      done = completed,
    ) =>
      offer(
        {
          key: `day:${date}:${field}`,
          kind: isFilled ? "change" : "new",
          label: `${date}: ${label}`,
          before,
          after,
          completed: done,
        },
        day.version,
      ) && usable;

    for (const [field, column, label] of DAY_FIELDS) {
      const value = dayValue(entry, field);
      if (!value) continue;
      const target = isText(field) ? value : (resolved.get(value) ?? null);
      if (target !== null && target === day[column]) continue;
      const before = isText(field)
        ? str(day[column])
        : (names.get(day[column] as string) ?? null);
      const after = isText(field) ? value : nameList([value]);
      const wanted = offerDay(field, label, before, after, !empty(day[column]));
      if (wanted && target !== null) {
        update("days", "trip_days", day.id, day.version, { [column]: target });
      }
    }

    const route = routeFields(entry);
    const next = { ...day, ...route };
    if (routeText(next) !== routeText(day)) {
      if (
        offerDay(
          "route",
          "Route",
          routeText(day),
          routeText(next),
          filled ||
            !!day.route_profile ||
            !!day.avoid_ferries ||
            !!day.use_unpaved,
        )
      ) {
        update("days", "trip_days", day.id, day.version, route);
      }
    }

    if (entry.stops.length === 0) return;
    const before = current.map((l) => l.place_id as string);
    const target = unique(entry.stops.map((r) => resolved.get(r) ?? null));
    if (
      target.length === entry.stops.length &&
      target.join() === before.join()
    ) {
      return;
    }
    const wanted = offerDay(
      "stops",
      "Zwischenstopps",
      before.length ? before.map((p) => names.get(p)).join(", ") : null,
      nameList(entry.stops),
      before.length > 0,
      completed ||
        [...before, ...target].some(
          (p) => linkOf.get(p)?.planning_status === "visited",
        ),
    );
    const refused = refusedMoves(entry, day.id, date, completed);
    if (!wanted) return;
    let position = 0;
    for (const ref of entry.stops) {
      const placeId = resolved.get(ref);
      if (!placeId) continue;
      if (placed.has(placeId)) {
        skipped(ref, date);
        continue;
      }
      if (refused.has(ref)) continue;
      placed.add(placeId);
      assign(placeId, day.id, ++position);
    }
    before.forEach((placeId) => released.add(placeId));
  });

  /** Ein Ort mit Tag wechselt nur mit eigener Zustimmung. */
  function refusedMoves(
    entry: PlanDayEntry,
    dayId: string | null,
    date: string,
    targetDone: boolean,
  ): Set<string> {
    return new Set(
      entry.stops.filter((ref) => {
        const placeId = resolved.get(ref);
        const link = placeId ? linkOf.get(placeId) : undefined;
        if (!placeId || !link) return false;
        if (link.planning_status === "discarded") {
          return !revive(ref, link, date);
        }
        if (dayId && link.trip_day_id === dayId) return false;
        const asks = link.trip_day_id || link.planning_status === "visited";
        return !!asks && !move(ref, placeId, date, targetDone);
      }),
    );
  }

  /** „Nicht mehr relevant“ wird nur auf Wunsch wieder eingeplant. */
  function revive(ref: string, link: Row, date: string): boolean {
    const wanted = offer(
      {
        key: `revive:${ref}`,
        kind: "change",
        label: `${refNames.get(ref)}: wieder einplanen`,
        before: "Nicht mehr relevant",
        after: `Geplant am ${date}`,
        completed: tripDone,
      },
      link.version,
    );
    if (wanted) {
      update("assign", "trip_places", link.id, link.version, {
        planning_status: "planned",
      });
    } else {
      problems.push(
        `${refNames.get(ref)}: nicht mehr relevant, fehlt am ${date}.`,
      );
    }
    return wanted;
  }

  function move(
    ref: string,
    placeId: string,
    date: string,
    targetDone: boolean,
  ): boolean {
    const link = linkOf.get(placeId)!;
    const source = days.find((d) => d.id === link.trip_day_id);
    return offer(
      {
        key: `move:${ref}`,
        kind: "change",
        label: `${refNames.get(ref)}: auf anderen Tag`,
        before: (source?.date as string) ?? "ohne Tag",
        after: date,
        completed:
          targetDone ||
          link.planning_status === "visited" ||
          (!!source && isDone(source.date as string, source.id)),
      },
      link.version,
    );
  }

  for (const placeId of released) {
    if (!placed.has(placeId)) assign(placeId, null, 0);
  }

  return {
    items,
    problems,
    newTrip,
    ops: Object.values(phases).flat(),
  };
}
