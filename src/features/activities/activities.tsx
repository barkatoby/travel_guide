"use client";

import { useState } from "react";
import { DayPlaceFields, TimeFields } from "@/components/trip-fields";
import { Field, Select } from "@/components/field";
import { ConfirmButton, FormDialog } from "@/components/form-dialog";
import { ErrorState, Loading } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { activitySchema, type FieldErrors } from "@/domain/forms";
import { formatDistance } from "@/domain/geo";
import {
  formatDuration,
  parseGpx,
  toGpx,
  type GpxTrack,
  type TrackPoint,
} from "@/domain/gpx";
import { ACTIVITY_KINDS, label } from "@/domain/travel-modules";
import { canOnTrip } from "@/domain/trip-permissions";
import { formatDateTime, formatDay } from "@/lib/format";
import { useQuery } from "@/lib/use-query";
import { getItinerary } from "@/services/data/itinerary";
import {
  deleteActivity,
  deleteRoute,
  listActivities,
  listGpxRoutes,
  saveActivity,
  type Activity,
} from "@/services/data/modules";
import type { TripWithRole } from "@/services/data/trips";
import { ElevationProfile } from "./elevation-profile";

export function Activities({ trip }: { trip: TripWithRole }) {
  const data = useQuery(`activities:${trip.id}`, async () => ({
    activities: await listActivities(trip.id),
    routes: await listGpxRoutes(trip.id),
    plan: await getItinerary(trip.id),
  }));
  if (data.error) {
    return <ErrorState error={data.error} onRetry={data.reload} />;
  }
  if (!data.data) return <Loading />;
  const { activities, routes, plan } = data.data;
  const editable = canOnTrip(trip.role, "trip:edit-content");
  const days = plan.days.map((d) => ({ id: d.id, label: formatDay(d.date) }));
  const places = [...new Map(plan.places.map((p) => [p.placeId, p.name]))];
  const names = new Map(places);

  const dialog = (activity?: Activity) => (
    <ActivityDialog
      tripId={trip.id}
      activity={activity}
      days={days}
      places={places}
      onSaved={data.reload}
    />
  );

  return (
    <>
      {editable && <div>{dialog()}</div>}
      {activities.length === 0 && (
        <p className="text-muted-foreground">Noch keine Aktivitäten.</p>
      )}
      {activities.length > 0 && (
        <ul className="flex flex-col gap-3">
          {activities.map((a) => (
            <li key={a.id} className="rounded-xl border bg-card p-4">
              <p className="font-medium break-words">{a.title}</p>
              <p className="text-sm text-muted-foreground">
                {[
                  label(ACTIVITY_KINDS, a.kind),
                  a.starts_at && formatDateTime(a.starts_at),
                  a.place_id && names.get(a.place_id),
                  a.difficulty &&
                    `Schwierigkeit ${a.difficulty}${a.difficulty_scale ? ` (${a.difficulty_scale})` : ""}`,
                ]
                  .filter(Boolean)
                  .join(", ")}
              </p>
              {a.distance_m !== null && (
                <p className="text-sm">
                  {[
                    formatDistance(a.distance_m),
                    a.ascent_m !== null && `${a.ascent_m} Hm aufwärts`,
                    a.descent_m !== null && `${a.descent_m} Hm abwärts`,
                    a.duration_s !== null && formatDuration(a.duration_s),
                  ]
                    .filter(Boolean)
                    .join(", ")}
                </p>
              )}
              <Details activity={a} />
              {editable && (
                <div className="mt-2 flex gap-2">
                  {dialog(a)}
                  <ConfirmButton
                    trigger="Löschen"
                    triggerLabel={`${a.title} löschen`}
                    triggerProps={{ variant: "ghost" }}
                    title="Aktivität löschen?"
                    description={`„${a.title}“ wird entfernt. Eine importierte Strecke bleibt, sie steht unten.`}
                    confirmLabel="Aktivität löschen"
                    onConfirm={async () => {
                      await deleteActivity(a.id);
                      data.reload();
                    }}
                  />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {routes.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2>Importierte Strecken</h2>
          <ul className="divide-y rounded-xl border bg-card">
            {routes.map((route) => (
              <li
                key={route.id}
                className="flex flex-wrap items-center justify-between gap-2 p-3"
              >
                <span>
                  {route.calculation_source!.slice(5)}
                  {route.distance_m !== null &&
                    `, ${formatDistance(route.distance_m)}`}
                </span>
                {editable && (
                  <ConfirmButton
                    trigger="Entfernen"
                    triggerLabel={`Strecke ${route.calculation_source!.slice(5)} entfernen`}
                    triggerProps={{ variant: "ghost" }}
                    title="Strecke entfernen?"
                    description="Die Linie verschwindet von der Karte."
                    confirmLabel="Strecke entfernen"
                    onConfirm={async () => {
                      await deleteRoute(route.id);
                      data.reload();
                    }}
                  />
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function Details({ activity: a }: { activity: Activity }) {
  const facts = [
    ["Start", a.start_point],
    ["Ziel", a.end_point],
    ["Saison", a.season],
    ["Sicherheit", a.safety_notes],
  ].filter(([, value]) => value);
  const track = a.track as TrackPoint[] | null;

  function download() {
    const url = URL.createObjectURL(
      new Blob([toGpx(a.title, track!)], { type: "application/gpx+xml" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `${a.title.replace(/[^\p{L}\p{N} _-]/gu, "") || "Strecke"}.gpx`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      {facts.length > 0 && (
        <dl className="mt-1 text-sm">
          {facts.map(([term, value]) => (
            <div key={term}>
              <dt className="inline text-muted-foreground">{term}: </dt>
              <dd className="inline break-words whitespace-pre-line">
                {value}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {track && (
        <div className="mt-2 flex flex-col items-start gap-2">
          <ElevationProfile title={a.title} track={track} />
          <Button variant="outline" onClick={download}>
            GPX-Datei herunterladen
          </Button>
        </div>
      )}
    </>
  );
}

function ActivityDialog({
  tripId,
  activity,
  days,
  places,
  onSaved,
}: {
  tripId: string;
  activity?: Activity;
  days: { id: string; label: string }[];
  places: [string, string][];
  onSaved: () => void;
}) {
  const [track, setTrack] = useState<GpxTrack | null>(null);
  const [fileError, setFileError] = useState<string>();

  async function read(file: File | undefined) {
    setTrack(null);
    setFileError(undefined);
    if (!file) return;
    try {
      if (file.size > 10_000_000) throw new Error("Höchstens 10 MB.");
      setTrack(parseGpx(await file.text()));
    } catch (error) {
      setFileError((error as Error).message);
    }
  }

  const title = activity ? "Aktivität bearbeiten" : "Neue Aktivität";
  return (
    <FormDialog
      title={title}
      trigger={activity ? "Bearbeiten" : title}
      triggerLabel={activity ? `${activity.title} bearbeiten` : undefined}
      triggerProps={activity ? { variant: "outline" } : undefined}
      schema={activitySchema}
      submitLabel="Aktivität speichern"
      onSubmit={async (input) => {
        await saveActivity(tripId, input, track, activity?.id);
        setTrack(null);
        onSaved();
      }}
    >
      {(errors: FieldErrors) => (
        <>
          <Field label="Name" error={errors.title}>
            <Input name="title" defaultValue={activity?.title} />
          </Field>
          <Field label="Art">
            <Select name="kind" defaultValue={activity?.kind ?? "hiking"}>
              {Object.entries(ACTIVITY_KINDS).map(([key, text]) => (
                <option key={key} value={key}>
                  {text}
                </option>
              ))}
            </Select>
          </Field>
          <DayPlaceFields days={days} places={places} value={activity} />
          <TimeFields value={activity} errors={errors} />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Schwierigkeit">
              <Input
                name="difficulty"
                defaultValue={activity?.difficulty ?? ""}
              />
            </Field>
            <Field label="Skala" hint="z. B. SAC">
              <Input
                name="difficulty_scale"
                defaultValue={activity?.difficulty_scale ?? ""}
              />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Startpunkt">
              <Input
                name="start_point"
                defaultValue={activity?.start_point ?? ""}
              />
            </Field>
            <Field label="Zielpunkt">
              <Input
                name="end_point"
                defaultValue={activity?.end_point ?? ""}
              />
            </Field>
          </div>
          <Field label="Saison" hint="z. B. Juni bis September">
            <Input name="season" defaultValue={activity?.season ?? ""} />
          </Field>
          <Field label="Sicherheitshinweise" error={errors.safety_notes}>
            <Textarea
              name="safety_notes"
              defaultValue={activity?.safety_notes ?? ""}
            />
          </Field>
          <Field
            label="GPX-Datei"
            error={fileError}
            hint={
              track
                ? `${formatDistance(track.distanceM)}${track.ascentM === null ? "" : `, ${track.ascentM} Hm aufwärts`}`
                : "Setzt Strecke, Höhenmeter und Dauer und zeigt die Linie auf der Karte."
            }
          >
            <Input
              type="file"
              accept=".gpx,application/gpx+xml"
              onChange={(e) => read(e.target.files?.[0])}
            />
          </Field>
        </>
      )}
    </FormDialog>
  );
}
