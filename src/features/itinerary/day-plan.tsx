"use client";

import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  GripVertical,
  X,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Checkbox, Field, Select } from "@/components/field";
import { ConfirmButton, FormDialog } from "@/components/form-dialog";
import { EmptyState, ErrorState, Loading } from "@/components/states";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { drivenTotals, suggestedVisit, type DrivenDay } from "@/domain/driven";
import { fuelPlan, fuelRange, type FuelStop } from "@/domain/fuel";
import { insertDay, mergeWithNext, splitDay, swapDays } from "@/domain/days";
import { daySchema, newDaySchema, rearrangeSchema } from "@/domain/forms";
import {
  addDays as shiftDate,
  datesBetween,
  localToday,
  moveItem,
} from "@/domain/trips";
import type { RouteProfile } from "@/domain/route-profile";
import { daySummary, type DayDistance } from "@/domain/routing";
import { dropStop } from "@/domain/stop-order";
import { useUser } from "@/features/auth/session";
import { formatDay, formatMeters } from "@/lib/format";
import { formatDistance } from "@/domain/geo";
import { formatDuration } from "@/domain/gpx";
import { useQuery } from "@/lib/use-query";
import {
  addDays,
  deleteDay,
  getItinerary,
  rearrangeDays,
  setAvoidFerries,
  setDayProfile,
  setDayStops,
  setUseUnpaved,
  updateDay,
  type TripDay,
} from "@/services/data/itinerary";
import {
  listActivities,
  listBookings,
  type Activity,
  type Booking,
} from "@/services/data/modules";
import { routeProblem } from "@/services/data/route-calculation";
import { getTripDistances } from "@/services/data/trip-distances";
import { DayList } from "./day-list";
import { DayProgram } from "./day-program";
import { FuelStops } from "./fuel-stops";
import { OffroadHint } from "./offroad-hint";
import { RainPlan } from "./rain-plan";
import { useDayWeather } from "./use-day-weather";
import { DrivenSummary } from "./driven";
import { ProfilePicker, profileSummary } from "./profile-picker";
import { PROFILE_LABELS } from "@/domain/route-profile";
import type { Place } from "@/services/data/places";
import type { DayForecast } from "./use-day-weather";
import { RouteAttribution } from "./route-attribution";
import { useRouteUpdates } from "./use-route-updates";
import { useStopDrag } from "./use-stop-drag";
import { useSwipe } from "./use-swipe";

type Itinerary = Awaited<ReturnType<typeof getItinerary>>;
type Stop = Itinerary["places"][number];
type Run = (action: () => Promise<void>) => Promise<void>;

export function DayPlan({
  tripId,
  start,
  end,
  canEdit,
}: {
  tripId: string;
  start: string | null;
  end: string | null;
  canEdit: boolean;
}) {
  const user = useUser();
  // „?tag=3“ zeigt nur diesen Tag, „?tag=alle“ alle zum Umplanen (auch Ziehen
  // von Tag zu Tag), sonst die Liste. In der Adresse, damit Neuladen bleibt.
  const tag = useSearchParams().get("tag");
  const selected = Number(tag);
  const [editing, setEditing] = useState<number | null>(null);
  const plan = useQuery(`itinerary:${tripId}`, () => getItinerary(tripId));
  const routing = useQuery(`distances:${tripId}`, () =>
    getTripDistances(user.id, tripId),
  );
  useRouteUpdates(
    tripId,
    routing.data?.distances,
    canEdit,
    routing.data?.driven,
    routing.data?.transfers,
  );
  const weather = useDayWeather(tripId, routing.data?.distances, localToday());
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError((e as Error).message);
    }
    plan.reload();
    setBusy(false);
  }
  const program = useQuery(`program:${tripId}`, async () => ({
    activities: await listActivities(tripId),
    bookings: await listBookings(tripId),
  }));
  const dragging = useStopDrag((linkId, to) => {
    const target = (plan.data?.places ?? [])
      .filter((p) => p.dayId === to.dayId)
      .map((p) => p.linkId);
    const next = dropStop(target, linkId, to.index);
    if (next) run(() => setDayStops(to.dayId, next));
  });

  // Tag wechseln, ohne den Server zu fragen (geht auch offline). „Ersetzen“,
  // damit „Zurück“ zur Liste führt und nicht durch alle Tage.
  function showDay(number: number) {
    if (number < 1 || number > (plan.data?.days.length ?? 0)) return;
    setEditing(null);
    window.history.replaceState(null, "", `?tag=${number}`);
    window.scrollTo(0, 0);
  }
  const swipe = useSwipe((step) => showDay(selected + step));

  if (plan.error && !plan.data) {
    return <ErrorState error={plan.error} onRetry={plan.reload} />;
  }
  if (!plan.data) return <Loading />;
  const { days, places } = plan.data;

  const existing = new Set(days.map((d) => d.date));
  const missing =
    start && end
      ? datesBetween(start, end).filter((d) => !existing.has(d))
      : [];
  const nextDate = days.length
    ? shiftDate(days[days.length - 1].date, 1)
    : (start ?? localToday());
  const today = localToday();
  const driven = routing.data?.driven ?? [];
  const totals = drivenTotals(driven, routing.data?.distances ?? []);
  const placeList = [...new Map(places.map((p) => [p.placeId, p])).values()];
  const vehicle = routing.data?.vehicle;
  const fuel = fuelPlan(
    (routing.data?.distances ?? []).map((d) => {
      const gone = driven.find((g) => g.dayId === d.dayId);
      return {
        dayId: d.dayId,
        meters: gone?.meters ?? d.meters,
        path: d.path,
        done: !!gone || d.date < today,
      };
    }),
    vehicle,
  );

  const open = Number.isInteger(selected) ? days[selected - 1] : undefined;
  const all = canEdit && tag === "alle";
  const edit = all || (canEdit && editing === selected);
  const names = new Map(
    (routing.data?.places ?? []).map((p) => [p.id, p.name]),
  );

  return (
    // Beim Bearbeiten nicht wischen: Ziehen und Eingaben gehen vor.
    <div className="flex flex-col gap-4" {...(open && !edit ? swipe : {})}>
      {open && (
        <div className="flex items-center justify-between gap-2">
          <Link href={`/reisen/${tripId}/planung`} className="py-2 underline">
            Alle Tage
          </Link>
          <div className="ml-auto flex items-center">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Vorheriger Tag"
              disabled={selected <= 1}
              onClick={() => showDay(selected - 1)}
            >
              <ChevronLeft />
            </Button>
            <span className="text-sm text-muted-foreground tabular-nums">
              {selected}/{days.length}
            </span>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Nächster Tag"
              disabled={selected >= days.length}
              onClick={() => showDay(selected + 1)}
            >
              <ChevronRight />
            </Button>
          </div>
          {canEdit && (
            <Button
              variant={edit ? "default" : "outline"}
              onClick={() => setEditing(edit ? null : selected)}
            >
              {edit ? "Fertig" : "Bearbeiten"}
            </Button>
          )}
        </div>
      )}
      {canEdit && !open && (
        <div className="flex flex-wrap gap-2">
          {days.length > 0 && (
            <Link
              href={`/reisen/${tripId}/planung${all ? "" : "?tag=alle"}`}
              className={buttonVariants({ variant: "outline" })}
            >
              {all ? "Fertig" : "Alle Tage bearbeiten"}
            </Link>
          )}
          {missing.length > 0 && (
            <Button
              disabled={busy}
              onClick={() => run(() => addDays(tripId, missing))}
            >
              {missing.length === 1
                ? "1 Reisetag anlegen"
                : `${missing.length} Reisetage anlegen`}
            </Button>
          )}
          <FormDialog
            title="Reisetag hinzufügen"
            trigger="Tag hinzufügen"
            triggerProps={{ variant: "outline" }}
            schema={newDaySchema}
            submitLabel="Tag speichern"
            onSubmit={async ({ date }) => {
              await addDays(tripId, [date]);
              plan.reload();
            }}
          >
            {(errors) => (
              <Field label="Datum" error={errors.date}>
                <Input type="date" name="date" defaultValue={nextDate} />
              </Field>
            )}
          </FormDialog>
        </div>
      )}
      {(error || plan.error) && (
        <p role="alert" className="text-destructive">
          {error ?? plan.error?.message}
        </p>
      )}
      {totals.days > 0 && (
        <p className="text-sm font-medium">
          Gefahren an {totals.days === 1 ? "1 Tag" : `${totals.days} Tagen`}:{" "}
          {formatDistance(totals.meters)}, geplant waren{" "}
          {formatDistance(totals.plannedMeters)}
          {totals.straight && " (teils Luftlinie)"}.
        </p>
      )}
      {routing.data && !fuelRange(vehicle) && days.length > 0 && (
        <p className="text-sm text-muted-foreground">
          Für Tankstopps: Trage beim{" "}
          <Link href="/einstellungen" className="underline">
            Fahrzeug
          </Link>{" "}
          Verbrauch und Tankgröße ein und wähle es in der{" "}
          <Link href={`/reisen/${tripId}`} className="underline">
            Reise
          </Link>
          .
        </p>
      )}
      {days.length === 0 && (
        <EmptyState title="Noch keine Reisetage">
          <p>
            {canEdit
              ? "Lege Tage einzeln an, oder trage in der Reise Beginn und Ende ein und lege alle auf einmal an."
              : "Für diese Reise ist noch nichts geplant."}
          </p>
        </EmptyState>
      )}
      {!open && !all && (
        <DayList
          tripId={tripId}
          days={days}
          distances={routing.data?.distances ?? []}
          names={names}
          today={today}
        />
      )}
      <ol className="flex flex-col gap-4 empty:hidden">
        {days.map((day, index) =>
          !all && day !== open ? null : (
            <DayCard
              key={day.id}
              number={index + 1}
              tripProfile={routing.data?.profile ?? "fast"}
              last={index === days.length - 1}
              tripId={tripId}
              day={day}
              places={places}
              canEdit={canEdit}
              editing={edit}
              isToday={day.date === today}
              outsideTrip={
                (!!start && day.date < start) || (!!end && day.date > end)
              }
              busy={busy}
              run={run}
              dragging={dragging}
              reload={plan.reload}
              distance={routing.data?.distances.find((d) => d.dayId === day.id)}
              driven={driven.find((d) => d.dayId === day.id)}
              suggestion={suggestedVisit(
                day,
                places,
                driven
                  .find((d) => d.dayId === days[index - 1]?.id)
                  ?.visited.at(-1) ??
                  routing.data?.distances.find((d) => d.dayId === day.id)
                    ?.fromId ??
                  null,
              )}
              placeList={placeList}
              activities={program.data?.activities ?? []}
              bookings={program.data?.bookings ?? []}
              fuel={fuel.get(day.id)}
              past={day.date <= today}
              forecast={day.date >= today ? weather.get(day.id) : undefined}
              tripPlaces={routing.data?.places ?? []}
              unlocated={[
                // Auch der vom Vortag geerbte Start.
                routing.data?.distances.find((d) => d.dayId === day.id)?.fromId,
                ...places
                  .filter((p) => p.dayId === day.id)
                  .map((p) => p.placeId),
                day.end_place_id,
                day.overnight_place_id,
              ]
                .filter((id, i, all) => id && all.indexOf(id) === i)
                .filter((id) => routing.data?.coordinates.get(id!) === null)
                .map((id) => places.find((p) => p.placeId === id)?.name)
                .filter((name) => name !== undefined)}
            />
          ),
        )}
      </ol>
      {(open || all) && routing.data?.distances.some((d) => d.road) && (
        <RouteAttribution
          scenic={routing.data.distances.some((d) => d.profile === "scenic")}
        />
      )}
    </div>
  );
}

function DayCard({
  number,
  tripProfile,
  last,
  tripId,
  day,
  places,
  canEdit,
  editing,
  isToday,
  outsideTrip,
  busy,
  run,
  dragging: { drag, start: startDrag },
  reload,
  distance,
  unlocated,
  driven,
  suggestion,
  placeList,
  past,
  forecast,
  tripPlaces,
  activities,
  bookings,
  fuel,
}: {
  number: number;
  tripProfile: RouteProfile;
  last: boolean;
  tripId: string;
  day: TripDay;
  places: Stop[];
  canEdit: boolean;
  /** Erst dann erscheinen die Knöpfe zum Umplanen. */
  editing: boolean;
  isToday: boolean;
  outsideTrip: boolean;
  busy: boolean;
  run: Run;
  dragging: ReturnType<typeof useStopDrag>;
  reload: () => void;
  distance: DayDistance | undefined;
  unlocated: string[];
  driven: DrivenDay | undefined;
  suggestion: string[];
  placeList: Stop[];
  past: boolean;
  forecast: DayForecast | undefined;
  tripPlaces: Place[];
  activities: Activity[];
  bookings: Booking[];
  fuel: FuelStop[] | undefined;
}) {
  const stops = places.filter((p) => p.dayId === day.id);
  const open = places.filter((p) => !p.dayId && p.status !== "discarded");
  const byPlace = new Map(places.map((p) => [p.placeId, p]));
  const start = day.start_place_id ? byPlace.get(day.start_place_id) : null;
  const end = day.end_place_id ? byPlace.get(day.end_place_id) : null;
  const night = day.overnight_place_id
    ? byPlace.get(day.overnight_place_id)
    : null;
  const ids = stops.map((s) => s.linkId);
  // Wohin der gezogene Stopp fällt, als Linie zwischen den Stopps.
  const over = drag?.over?.dayId === day.id ? drag.over.index : null;
  const others = stops.filter((s) => s.linkId !== drag?.linkId);
  const label = `Tag ${number}`;
  const anchor = `tag-${number}`;

  return (
    <li
      id={anchor}
      data-drop-day={editing ? day.id : undefined}
      className={`rounded-xl border bg-card p-4 ${isToday ? "border-l-4 border-l-signal" : ""} ${over === null ? "" : "ring-3 ring-ring/50"}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-xl">
            {label}
            {day.title && `: ${day.title}`}
          </h2>
          <p className="text-sm text-muted-foreground">
            {formatDay(day.date)}
            {isToday && ", heute"}
            {outsideTrip && ", außerhalb des Reisezeitraums"}
          </p>
        </div>
        {editing && (
          <FormDialog
            title={`${label} bearbeiten`}
            trigger="Angaben"
            triggerLabel={`${label} bearbeiten`}
            triggerProps={{ variant: "ghost" }}
            schema={daySchema}
            submitLabel="Tag speichern"
            onSubmit={async (input) => {
              await updateDay(day, input);
              reload();
            }}
          >
            {(errors) => (
              <>
                <Field label="Überschrift" error={errors.title}>
                  <Input name="title" defaultValue={day.title ?? ""} />
                </Field>
                {(
                  [
                    ["start_place_id", "Start"],
                    ["end_place_id", "Ziel"],
                    ["overnight_place_id", "Übernachtung"],
                    ["rain_place_id", "Plan B bei schlechtem Wetter"],
                  ] as const
                ).map(([name, text]) => (
                  <Field key={name} label={text}>
                    <Select name={name} defaultValue={day[name] ?? ""}>
                      <option value="">Offen</option>
                      {places.map((p) => (
                        <option key={p.placeId} value={p.placeId}>
                          {p.name}
                        </option>
                      ))}
                    </Select>
                  </Field>
                ))}
                <Field label="Notizen für alle" error={errors.notes}>
                  <Textarea name="notes" defaultValue={day.notes ?? ""} />
                </Field>
              </>
            )}
          </FormDialog>
        )}
      </div>

      <DayProgram
        day={day}
        dayLabel={label}
        activities={activities}
        bookings={bookings}
      />
      <DayRoute
        tripProfile={tripProfile}
        day={day}
        label={label}
        distance={distance}
        unlocated={unlocated}
        canEdit={editing}
        busy={busy}
        run={run}
      />
      {fuel && (
        <div className="mt-2 text-sm">
          <FuelStops stops={fuel} dayLabel={label} straight={!distance?.road} />
        </div>
      )}
      <RainPlan
        tripId={tripId}
        dayId={day.id}
        label={label}
        planB={
          day.rain_place_id ? (byPlace.get(day.rain_place_id) ?? null) : null
        }
        forecast={forecast}
        places={tripPlaces}
        canEdit={canEdit}
        busy={busy}
        run={run}
      />
      <ol aria-label={`Ablauf ${label}`} className="spine mt-4">
        <Station label="Start" place={start} />
        {stops.map((stop, index) => (
          <li
            key={stop.linkId}
            data-stop={stop.linkId}
            className={`${drag?.linkId === stop.linkId ? "opacity-40" : ""} ${
              over !== null && others[over] === stop
                ? "shadow-[0_-3px_0_var(--signal)]"
                : over === others.length && others.at(-1) === stop
                  ? "shadow-[0_3px_0_var(--signal)]"
                  : ""
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-1">
              <span className="flex items-center gap-1">
                {editing && (
                  // Nur für Zeiger; mit der Tastatur sortieren die Pfeile.
                  <Button
                    variant="ghost"
                    size="icon"
                    tabIndex={-1}
                    aria-label={`${stop.name} ziehen`}
                    className="cursor-grab touch-none text-muted-foreground"
                    disabled={busy}
                    onPointerDown={(e) => startDrag(e, stop.linkId)}
                  >
                    <GripVertical aria-hidden />
                  </Button>
                )}
                <Link
                  href={`/orte/${stop.placeId}`}
                  className="hover:underline"
                >
                  {stop.name}
                </Link>
              </span>
              {editing && (
                <span className="flex">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`${stop.name} früher`}
                    disabled={busy || index === 0}
                    onClick={() =>
                      run(() => setDayStops(day.id, moveItem(ids, index, -1)))
                    }
                  >
                    <ArrowUp aria-hidden />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`${stop.name} später`}
                    disabled={busy || index === stops.length - 1}
                    onClick={() =>
                      run(() => setDayStops(day.id, moveItem(ids, index, 1)))
                    }
                  >
                    <ArrowDown aria-hidden />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`${stop.name} von ${label} nehmen`}
                    disabled={busy}
                    onClick={() => run(() => setDayStops(null, [stop.linkId]))}
                  >
                    <X aria-hidden />
                  </Button>
                </span>
              )}
            </div>
          </li>
        ))}
        <Station label="Ziel" place={end} />
        <Station label="Übernachtung" place={night} />
      </ol>

      {editing && open.length > 0 && (
        <Select
          aria-label={`Zwischenstopp zu ${label} hinzufügen`}
          className="max-w-72"
          value=""
          disabled={busy}
          onChange={(event) => {
            const id = event.target.value;
            run(() => setDayStops(day.id, [...ids, id]));
          }}
        >
          <option value="">Zwischenstopp hinzufügen …</option>
          {open.map((p) => (
            <option key={p.linkId} value={p.linkId}>
              {p.name}
            </option>
          ))}
        </Select>
      )}
      {(past || driven) && (
        <DrivenSummary
          tripId={tripId}
          dayId={day.id}
          label={label}
          planned={distance}
          driven={driven}
          suggestion={suggestion}
          places={placeList}
          canEdit={canEdit}
          reload={reload}
        />
      )}
      {editing && (
        <div className="mt-2 flex justify-end gap-2">
          <FormDialog
            title={`${label} umstellen`}
            trigger="Umstellen"
            triggerLabel={`${label} umstellen`}
            triggerProps={{ variant: "ghost" }}
            schema={rearrangeSchema}
            submitLabel="Umstellen"
            onSubmit={async ({ change }) => {
              const i = number - 1;
              await rearrangeDays(tripId, (days) => {
                if (change === "earlier") return swapDays(days, i, -1);
                if (change === "later") return swapDays(days, i, 1);
                if (change === "insert") return insertDay(days, i);
                if (change === "merge") return mergeWithNext(days, i);
                return splitDay(days, i, Number(change.split(":")[1]));
              });
              reload();
            }}
          >
            {() => (
              <Field
                label="Was soll passieren?"
                hint="Die Daten der Tage bleiben, ihr Inhalt wandert."
              >
                <Select name="change">
                  {number > 1 && (
                    <option value="earlier">Einen Tag früher</option>
                  )}
                  {!last && <option value="later">Einen Tag später</option>}
                  <option value="insert">Leeren Tag davor einfügen</option>
                  {!last && (
                    <option value="merge">
                      Mit Tag {number + 1} zusammenführen
                    </option>
                  )}
                  {stops.slice(1).map((stop, k) => (
                    <option key={stop.linkId} value={`split:${k + 1}`}>
                      Ab {stop.name} einen neuen Tag beginnen
                    </option>
                  ))}
                </Select>
              </Field>
            )}
          </FormDialog>
          <ConfirmButton
            trigger="Tag löschen"
            triggerLabel={`${label} löschen`}
            triggerProps={{ variant: "ghost" }}
            title={`${label} löschen?`}
            description="Die Orte bleiben in der Reise und lassen sich anderen Tagen zuordnen."
            confirmLabel="Tag löschen"
            onConfirm={async () => {
              await deleteDay(day.id);
              reload();
            }}
          />
        </div>
      )}
    </li>
  );
}

/** Kilometer, Fahrzeit und Schalter der Route eines Tages. */
function DayRoute({
  tripProfile,
  day,
  label,
  distance,
  unlocated,
  canEdit,
  busy,
  run,
}: {
  tripProfile: RouteProfile;
  day: TripDay;
  label: string;
  distance: DayDistance | undefined;
  unlocated: string[];
  canEdit: boolean;
  busy: boolean;
  run: Run;
}) {
  if (!distance) return null;
  const vehicle = distance.options.vehicle;
  const problem = distance.road ? null : routeProblem(distance.key);
  return (
    <div className="mt-2 flex flex-col gap-1 text-sm">
      {distance.key && !canEdit && (
        <p className="text-muted-foreground">
          Route: {PROFILE_LABELS[distance.profile]}
          {day.avoid_ferries && ", ohne Fähre"}
        </p>
      )}
      {distance.key && canEdit && (
        <ProfilePicker
          label={`Route ${label}`}
          value={distance.profile}
          disabled={busy}
          onChange={(profile) =>
            run(() =>
              setDayProfile(day.id, profile === tripProfile ? null : profile),
            )
          }
        />
      )}
      {distance.meters > 0 && (
        <p className="font-medium">{daySummary(distance)}</p>
      )}
      <OffroadHint day={distance} />
      {distance.road && distance.profile !== "fast" && distance.info && (
        <p>{profileSummary(distance.profile, distance.info)}</p>
      )}
      {distance.road && (
        <p className="text-muted-foreground">
          Fahrzeit geschätzt, ohne Pausen und Wartezeit an Fähren.{" "}
          {vehicle
            ? `Gerechnet mit Höhe ${formatMeters(vehicle.height)} inkl. Reserve. Höhen nur, soweit in der Karte eingetragen. Schilder gehen vor.`
            : "Ohne Fahrzeugmaße gerechnet."}
        </p>
      )}
      {distance.road && distance.hasFerry && distance.options.avoidFerries && (
        <p>Fähre nötig: Es gibt keinen Weg ohne.</p>
      )}
      {distance.alternative && (
        <div className="flex flex-col items-start gap-1 rounded-lg border border-dashed p-3">
          <p className="font-medium">
            Mit Schotter: {formatDistance(distance.alternative.distanceM ?? 0)}{" "}
            · ca. {formatDuration(distance.alternative.durationS ?? 0)} ·{" "}
            {formatDistance(distance.alternative.unpavedM ?? 0)} Schotter
            {distance.alternative.hasFerry && " · mit Fähre"}
          </p>
          <p className="text-muted-foreground">
            Befahrbarkeit vor Ort prüfen (Schranken, Maut, Sperrungen).
          </p>
          {canEdit && (
            <Button
              variant="outline"
              aria-label={`Schotter-Alternative nehmen, ${label}`}
              disabled={busy}
              onClick={() => run(() => setUseUnpaved(day.id, true))}
            >
              Diese nehmen
            </Button>
          )}
        </div>
      )}
      {canEdit && day.use_unpaved && (
        <Button
          variant="outline"
          className="self-start"
          aria-label={`Wieder die schnellste Route, ${label}`}
          disabled={busy}
          onClick={() => run(() => setUseUnpaved(day.id, false))}
        >
          Schotter gewählt: wieder die schnellste Route
        </Button>
      )}
      {problem && <p className="text-destructive">{problem}</p>}
      {unlocated.length > 0 && (
        <p className="text-muted-foreground">
          Ohne Position, nicht in der Route: {unlocated.join(", ")}
        </p>
      )}
      {canEdit && distance.key && (
        <Checkbox
          label="Fähre vermeiden"
          aria-label={`Fähre vermeiden, ${label}`}
          // Ungesteuert, damit der Haken beim Speichern nicht zurückspringt.
          key={String(day.avoid_ferries)}
          defaultChecked={day.avoid_ferries}
          disabled={busy}
          onChange={(event) => {
            const avoid = event.target.checked;
            run(() => setAvoidFerries(day.id, avoid));
          }}
        />
      )}
    </div>
  );
}

function Station({
  label,
  place,
}: {
  label: string;
  place: Stop | null | undefined;
}) {
  return (
    <li data-end={!!place}>
      <span className="text-muted-foreground">{label}: </span>
      {place ? (
        <Link href={`/orte/${place.placeId}`} className="hover:underline">
          {place.name}
        </Link>
      ) : (
        <span className="text-muted-foreground">offen</span>
      )}
    </li>
  );
}
