"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { Checkbox, Field, Select } from "@/components/field";
import { EmptyState, ErrorState, Loading } from "@/components/states";
import { Button } from "@/components/ui/button";
import { formatDistance, pathLength } from "@/domain/geo";
import { formatDuration } from "@/domain/gpx";
import type { Coordinates } from "@/domain/places";
import { samplePath } from "@/domain/scenery";
import {
  distanceToPath,
  SIGHT_KINDS,
  sightList,
  type FoundSight,
  type SavedSight,
  type Sight,
  type SightKind,
} from "@/domain/sights";
import { localToday } from "@/domain/trips";
import { useUser } from "@/features/auth/session";
import { MapCanvas } from "@/features/map/map-canvas";
import { useOnline } from "@/features/offline/use-sync-status";
import { formatDate } from "@/lib/format";
import { useQuery } from "@/lib/use-query";
import { listCategories, listSources } from "@/services/data/places";
import { saveSight } from "@/services/data/sights";
import { getTripDistances } from "@/services/data/trip-distances";
import { wikipediaUrl } from "@/services/discovery/wikimedia";
import { requestRoute, requestSights } from "@/services/routing/client";
import { SightPhotos } from "./sight-photos";

const WHOLE_TRIP = "all";
const DISTANCES_M = [1000, 3000, 10_000];
const PAGE = 20;
const KIND_OF_CATEGORY: Record<string, SightKind> = {
  sight: "sight",
  activity: "sight",
  nature: "nature",
};
const MAP_CATEGORY: Record<SightKind, string> = {
  sight: "sight",
  nature: "nature",
  waterfall: "nature",
  viewpoint: "nature",
};

async function load(userId: string, tripId: string) {
  const trip = await getTripDistances(userId, tripId);
  const category = new Map<string, SightKind>();
  const categories = await listCategories();
  for (const c of categories) {
    const kind = KIND_OF_CATEGORY[c.key];
    if (kind) category.set(c.id, kind);
  }
  const links = new Map(trip.plan.places.map((p) => [p.placeId, p]));
  const saved: SavedSight[] = await Promise.all(
    trip.places.flatMap((place) => {
      const link = links.get(place.id);
      const kind = category.get(place.category_id ?? "");
      if (!link || !kind || link.status === "discarded") return [];
      return [
        listSources(place.id).then((sources) => ({
          id: place.id,
          name: place.name,
          kind,
          coordinates: place.coordinates,
          sourceUrls: sources.map((s) => s.url),
          dayId: link.dayId,
        })),
      ];
    }),
  );
  const days = trip.plan.days.map((day, i) => {
    const distance = trip.distances.find((d) => d.dayId === day.id);
    const path = distance
      ? distance.road
        ? distance.path
        : distance.waypoints
      : [];
    return {
      id: day.id,
      date: day.date,
      road: !!distance?.road,
      path,
      label: `Tag ${i + 1}, ${formatDate(day.date)}${day.title ? `: ${day.title}` : ""}`,
      short: `Tag ${i + 1}`,
    };
  });
  return { saved, days, categories };
}

type Day = Awaited<ReturnType<typeof load>>["days"][number];

/** Treffer je Strecke, damit ein Tageswechsel nichts neu abfragt. */
const searched = new Map<string, { hits: FoundSight[]; failed: number }>();

const searchKey = (path: Coordinates[]) =>
  path.length
    ? `${path.length}|${Math.round(pathLength(path))}|${path[0].lat},${path[0].lng}|${path.at(-1)!.lat},${path.at(-1)!.lng}`
    : "";

function nearestDay(at: Coordinates | null, days: Day[]) {
  if (!at) return null;
  let best: { day: Day; distanceM: number; nearest: Coordinates } | null = null;
  for (const day of days) {
    const found = distanceToPath(at, day.path);
    if (found && (!best || found.distanceM < best.distanceM)) {
      best = { day, ...found };
    }
  }
  return best;
}

/** Was es zu sehen gibt und wie weit es von der Strecke liegt. */
export function SightList({
  tripId,
  canEdit,
}: {
  tripId: string;
  canEdit: boolean;
}) {
  const user = useUser();
  const online = useOnline();
  const data = useQuery(`sights:${tripId}`, () => load(user.id, tripId));
  const [chosen, setChosen] = useState("");
  const [kind, setKind] = useState<SightKind | "">("");
  const [withinM, setWithin] = useState(DISTANCES_M[1]);
  const [notableOnly, setNotableOnly] = useState(true);
  const [shown, setShown] = useState(PAGE);
  const [result, setResult] = useState<{
    key: string;
    hits: FoundSight[];
    failed: number;
  } | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<string[]>([]);
  const saving = useRef(new Set<string>());
  const map = useRef<HTMLDivElement>(null);

  const days = data.data?.days;
  const today = localToday();
  const withPath = days?.filter((d) => d.path.length > 0) ?? [];
  const fallback =
    (withPath.find((d) => d.date >= today) ?? withPath[0])?.id ?? WHOLE_TRIP;
  const dayId = chosen || fallback;
  const day = days?.find((d) => d.id === dayId);
  const path = useMemo(() => day?.path ?? [], [day]);
  const key = searchKey(path);
  const found = result?.key === key ? result : searched.get(key);

  if (data.error) {
    return <ErrorState error={data.error} onRetry={data.reload} />;
  }
  if (!data.data || !days) return <Loading />;

  const list = sightList(
    data.data.saved,
    day ? (found?.hits ?? []) : [],
    path,
    {
      kind,
      withinM,
      notableOnly,
    },
  );
  const visible = list.slice(0, shown);

  async function search() {
    setBusy(true);
    setError(null);
    try {
      const step = Math.max(3000, pathLength(path) / 1000);
      const answer = await requestSights(samplePath(path, step));
      // Teilergebnisse nicht merken, damit erneutes Suchen sie ergänzt.
      if (!answer.failed) searched.set(key, answer);
      setResult({ key, ...answer });
      setShown(PAGE);
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  }

  async function keep(sight: Sight) {
    if (!sight.found || saving.current.has(sight.key)) return;
    saving.current.add(sight.key);
    setPending([...saving.current]);
    setError(null);
    const categoryKey = MAP_CATEGORY[sight.kind];
    try {
      await saveSight(
        user.id,
        tripId,
        sight.found,
        data.data!.categories.find((c) => c.key === categoryKey)?.id ?? null,
      );
      data.reload();
    } catch (e) {
      setError((e as Error).message);
    }
    saving.current.delete(sight.key);
    setPending([...saving.current]);
  }

  function showOnMap(sight: Sight) {
    setSelected(sight.key);
    map.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Field label="Reisetag" className="col-span-2 lg:col-span-1">
          <Select
            value={dayId}
            onChange={(e) => {
              setChosen(e.target.value);
              setShown(PAGE);
              setError(null);
            }}
          >
            <option value={WHOLE_TRIP}>Ganze Reise (nur gespeicherte)</option>
            {days.map((d) => (
              <option key={d.id} value={d.id} disabled={d.path.length === 0}>
                {d.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Art">
          <Select
            value={kind}
            onChange={(e) => setKind(e.target.value as SightKind | "")}
          >
            <option value="">Alle</option>
            {Object.entries(SIGHT_KINDS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Abstand zur Strecke">
          <Select
            value={withinM}
            onChange={(e) => setWithin(Number(e.target.value))}
          >
            {DISTANCES_M.map((m) => (
              <option key={m} value={m}>
                bis {formatDistance(m)}
              </option>
            ))}
            <option value={0}>beliebig</option>
          </Select>
        </Field>
        <Checkbox
          label="Kleinkram ausblenden"
          checked={notableOnly}
          onChange={(e) => setNotableOnly(e.target.checked)}
        />
      </div>
      <p className="text-sm text-muted-foreground">
        Die Filter gelten für neue Funde. Gespeicherte Orte stehen immer dabei.
      </p>

      {day && (
        <div>
          <Button disabled={busy || !online} onClick={search}>
            {busy ? "Suche läuft …" : "Entlang der Strecke suchen"}
          </Button>
          {!day.road && (
            <p className="mt-1 text-sm text-muted-foreground">
              Für diesen Tag gibt es keine Straßenroute. Gesucht wird um seine
              Stationen.
            </p>
          )}
          {!online && (
            <p className="mt-1 text-sm text-muted-foreground">
              Suche und Fotos brauchen eine Verbindung.
            </p>
          )}
        </div>
      )}
      {withPath.length === 0 && (
        <p className="text-sm">
          Für neue Funde braucht ein Reisetag einen Ort mit Koordinaten. Lege
          ihn im Tagesplan fest.
        </p>
      )}
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
      {day && found && (
        <p role="status" className="text-sm text-muted-foreground">
          {found.hits.length === 1 ? "1 Fund" : `${found.hits.length} Funde`}{" "}
          entlang der Strecke.
          {found.failed > 0 &&
            " Ein Teil der Strecke ließ sich nicht absuchen, bitte noch einmal suchen."}
        </p>
      )}

      {list.length === 0 ? (
        <EmptyState title="Noch nichts zu zeigen">
          <p>
            {found
              ? "Kein Fund passt zu den Filtern."
              : "Wähle einen Reisetag und suche entlang der Strecke."}
          </p>
        </EmptyState>
      ) : (
        <>
          <div ref={map}>
            <MapCanvas
              places={visible.flatMap((s) =>
                s.coordinates
                  ? [
                      {
                        id: s.key,
                        name: s.name,
                        categoryKey: MAP_CATEGORY[s.kind],
                        category_id: null,
                        coordinates: s.coordinates,
                        description: null,
                        address: null,
                        trips: [],
                      },
                    ]
                  : [],
              )}
              lines={
                day && path.length > 1
                  ? [
                      {
                        layer: day.road ? "planned" : "days",
                        path,
                        meters: pathLength(path),
                      },
                    ]
                  : []
              }
              selectedId={selected}
              position={null}
              fitKey={`${dayId}|${visible.length}`}
              onSelect={setSelected}
              onCenter={() => {}}
              heightClass="h-72"
            />
          </div>
          <ul aria-label="Sehenswürdigkeiten" className="flex flex-col gap-3">
            {visible.map((sight) => (
              <SightCard
                key={sight.key}
                sight={sight}
                best={nearestDay(sight.coordinates, day ? [day] : withPath)}
                selected={selected === sight.key}
                canEdit={canEdit}
                saving={pending.includes(sight.key)}
                online={online}
                onShow={() => showOnMap(sight)}
                onKeep={() => keep(sight)}
              />
            ))}
          </ul>
          {list.length > shown && (
            <Button variant="outline" onClick={() => setShown(shown + PAGE)}>
              Mehr anzeigen ({list.length - shown} weitere)
            </Button>
          )}
        </>
      )}
      <p className="text-xs text-muted-foreground">
        Fotos: Wikimedia Commons.{" "}
        <a href="https://www.geoapify.com/" className="underline">
          Powered by Geoapify
        </a>
        , ©{" "}
        <a href="https://www.openstreetmap.org/copyright" className="underline">
          OpenStreetMap
        </a>
      </p>
    </div>
  );
}

function SightCard({
  sight,
  best,
  selected,
  canEdit,
  saving,
  online,
  onShow,
  onKeep,
}: {
  sight: Sight;
  best: ReturnType<typeof nearestDay>;
  selected: boolean;
  canEdit: boolean;
  saving: boolean;
  online: boolean;
  onShow: () => void;
  onKeep: () => void;
}) {
  const [drive, setDrive] = useState<{ from: string; text: string } | null>(
    null,
  );
  const article = wikipediaUrl(sight.wikipedia);
  const from = best ? `${best.nearest.lat},${best.nearest.lng}` : "";

  async function calculate() {
    if (!best || !sight.coordinates) return;
    setDrive({ from, text: "Fahrweg wird berechnet …" });
    try {
      const route = await requestRoute({
        points: [best.nearest, sight.coordinates],
        avoidFerries: false,
      });
      setDrive({
        from,
        text: `Von der Strecke hin: ${formatDistance(route.distanceM)}, ca. ${formatDuration(route.durationS)}${route.hasFerry ? ", mit Fähre" : ""}. Zurück etwa noch einmal so viel.`,
      });
    } catch (e) {
      setDrive({ from, text: (e as Error).message });
    }
  }

  return (
    <li
      className={`flex flex-col gap-2 rounded-xl border bg-card p-3 ${selected ? "ring-2 ring-primary" : ""}`}
    >
      <div>
        <h2 className="font-display text-lg break-words">{sight.name}</h2>
        <p className="text-sm text-muted-foreground">
          {[
            SIGHT_KINDS[sight.kind],
            sight.placeId && "gespeichert",
            best &&
              `${formatDistance(best.distanceM)} Luftlinie von der Strecke (${best.day.short})`,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>
      <SightPhotos
        name={sight.name}
        wikidata={sight.wikidata}
        coordinates={sight.coordinates}
      />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        {sight.coordinates && (
          <>
            <Button variant="outline" onClick={onShow}>
              Auf Karte zeigen
            </Button>
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${sight.coordinates.lat},${sight.coordinates.lng}`}
              target="_blank"
              rel="noopener noreferrer"
              className="py-1 underline"
            >
              Google Maps
            </a>
          </>
        )}
        {article && (
          <a
            href={article}
            target="_blank"
            rel="noopener noreferrer"
            className="py-1 underline"
          >
            Wikipedia
          </a>
        )}
        {best && sight.coordinates && (
          <Button variant="outline" disabled={!online} onClick={calculate}>
            Fahrweg berechnen
          </Button>
        )}
        {sight.placeId ? (
          <Link href={`/orte/${sight.placeId}`} className="py-1 underline">
            Zum Ort
          </Link>
        ) : (
          canEdit && (
            <Button disabled={saving} onClick={onKeep}>
              Vormerken
            </Button>
          )
        )}
      </div>
      {drive?.from === from && (
        <p role="status" className="text-sm">
          {drive.text}
        </p>
      )}
    </li>
  );
}
