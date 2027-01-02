"use client";

import {
  Bike,
  Binoculars,
  ChevronRight,
  Footprints,
  Landmark,
  Sailboat,
  Route,
  Tent,
} from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Checkbox, Field, Select } from "@/components/field";
import { recordVisit } from "@/components/layout/back-button";
import { EmptyState, ErrorState, Loading } from "@/components/states";
import { Button } from "@/components/ui/button";
import { formatDistance, pathLength } from "@/domain/geo";
import type { Coordinates } from "@/domain/places";
import { samplePath } from "@/domain/scenery";
import {
  CATEGORIES,
  categoryOf,
  distanceToPath,
  filterSights,
  kindLabel,
  ratingOf,
  sightList,
  type Category,
  type FoundSight,
  type Sight,
} from "@/domain/sights";
import { localToday } from "@/domain/trips";
import { useUser } from "@/features/auth/session";
import { useOnline } from "@/features/offline/use-sync-status";
import { useQuery } from "@/lib/use-query";
import { loadDiscover, type DiscoverDay } from "@/services/data/discover";
import { addToDay, savePersonalData } from "@/services/data/places";
import { saveSight } from "@/services/data/sights";
import { requestSights } from "@/services/routing/client";
import { SightDetail, type Best } from "./sight-detail";
import { SightThumb } from "./sight-photos";
import { Stars } from "./stars";

const WHOLE_TRIP = "all";
const DISTANCES_M = [3000, 10_000, 30_000];
const PAGE = 20;
const ENTRY = "eintrag";

const ICONS: Record<Category, typeof Landmark> = {
  sight: Landmark,
  wild: Tent,
  hiking: Footprints,
  water: Sailboat,
  riding: Route,
  wildlife: Binoculars,
  other: Bike,
};
/** Ortskategorie, unter der ein Fund gespeichert wird. */
const PLACE_CATEGORY: Partial<Record<FoundSight["kind"], string>> = {
  sight: "sight",
};

/** Treffer je Strecke, damit ein Tageswechsel nichts neu abfragt. */
const searched = new Map<string, { hits: FoundSight[]; failed: number }>();

const searchKey = (path: Coordinates[]) =>
  path.length
    ? `${path.length}|${Math.round(pathLength(path))}|${path[0].lat},${path[0].lng}|${path.at(-1)!.lat},${path.at(-1)!.lng}`
    : "";

function nearestDay(at: Coordinates | null, days: DiscoverDay[]): Best | null {
  if (!at) return null;
  let best: Best | null = null;
  for (const day of days) {
    const found = distanceToPath(at, day.path);
    if (found && (!best || found.distanceM < best.distanceM)) {
      best = { day, ...found };
    }
  }
  return best;
}

/** Sehenswertes und Aktivitäten, knapp als Liste, alles Weitere im Eintrag. */
export function Discover({
  tripId,
  canEdit,
}: {
  tripId: string;
  canEdit: boolean;
}) {
  const user = useUser();
  const online = useOnline();
  const opened = useSearchParams().get(ENTRY);
  const data = useQuery(`discover:${tripId}`, () =>
    loadDiscover(user.id, tripId),
  );
  const [chosen, setChosen] = useState("");
  const [category, setCategory] = useState<Category | "">("");
  const [minStars, setMinStars] = useState(0);
  const [withinM, setWithin] = useState(DISTANCES_M[1]);
  const [everything, setEverything] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const [result, setResult] = useState<{
    key: string;
    hits: FoundSight[];
    failed: number;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [writing, setWriting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scroll = useRef(0);
  const saving = useRef(false);

  const days = data.data?.days;
  const today = localToday();
  const withPath = days?.filter((d) => d.path.length > 0) ?? [];
  const fallback =
    (withPath.find((d) => d.date >= today) ?? withPath[0])?.id ?? WHOLE_TRIP;
  const dayId = chosen || fallback;
  const day = days?.find((d) => d.id === dayId) ?? null;
  const path = useMemo(() => day?.path ?? [], [day]);
  const key = searchKey(path);
  const found = result?.key === key ? result : searched.get(key);

  // Eintrag und Liste teilen sich einen Pfad; so führt „Zurück“ zur Liste.
  useEffect(() => {
    recordVisit(location.pathname + location.search);
    window.scrollTo(0, opened ? 0 : scroll.current);
  }, [opened]);

  if (data.error) {
    return <ErrorState error={data.error} onRetry={data.reload} />;
  }
  if (!data.data || !days) return <Loading />;

  const all = sightList(data.data.saved, day ? (found?.hits ?? []) : [], path);
  const list = filterSights(all, {
    category,
    minStars,
    withinM,
    notableOnly: !everything,
  });
  const entry = opened ? all.find((s) => s.key === opened) : undefined;

  const urlOf = (key: string) =>
    `${location.pathname}?${ENTRY}=${encodeURIComponent(key)}`;

  function open(sight: Sight) {
    scroll.current = window.scrollY;
    setError(null);
    history.pushState(null, "", urlOf(sight.key));
  }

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

  /** Speichert einen Fund, falls nötig, und führt dann die Änderung aus. */
  async function write(
    sight: Sight,
    change?: (placeId: string, linkId: string) => Promise<unknown>,
  ) {
    if (saving.current) return;
    saving.current = true;
    setWriting(true);
    setError(null);
    try {
      let placeId = sight.placeId;
      let linkId = data.data!.details.get(sight.key)?.linkId ?? null;
      if (sight.found) {
        const wanted = PLACE_CATEGORY[sight.found.kind] ?? "nature";
        const ids = await saveSight(
          user.id,
          tripId,
          sight.found,
          data.data!.categories.find((c) => c.key === wanted)?.id ?? null,
        );
        ({ placeId, linkId } = ids);
        // Der Fund steht jetzt als Ort in der Liste.
        recordVisit(urlOf(ids.placeId), true);
        history.replaceState(null, "", urlOf(ids.placeId));
      }
      if (change && placeId && linkId) await change(placeId, linkId);
    } catch (e) {
      setError((e as Error).message);
    }
    data.reload();
    saving.current = false;
    setWriting(false);
  }

  const alert = error && (
    <p role="alert" className="text-destructive">
      {error}
    </p>
  );

  if (entry) {
    const details = data.data.details.get(entry.key) ?? null;
    const best = nearestDay(entry.coordinates, day ? [day] : withPath);
    const personal = details?.place?.personal;
    return (
      <>
        {alert}
        <SightDetail
          key={entry.key}
          sight={entry}
          details={details}
          best={best}
          tripId={tripId}
          day={day ?? best?.day ?? null}
          canEdit={canEdit}
          online={online}
          busy={writing}
          onKeep={() => write(entry)}
          onAddToDay={(target) =>
            write(entry, (_, linkId) => addToDay(linkId, target))
          }
          onRate={(stars) =>
            write(entry, (placeId) =>
              savePersonalData(user.id, placeId, {
                note: personal?.note ?? null,
                is_favorite: personal?.is_favorite ?? false,
                // Noch einmal derselbe Stern nimmt die eigene Wertung zurück.
                rating:
                  ratingOf(personal?.rating, null)?.stars === stars
                    ? null
                    : stars,
              }),
            )
          }
        />
      </>
    );
  }

  const filtered = (change: () => void) => {
    change();
    setShown(PAGE);
  };

  return (
    <div className="flex flex-col gap-3">
      <Field label="Reisetag">
        <Select
          value={dayId}
          onChange={(e) =>
            filtered(() => {
              setChosen(e.target.value);
              setError(null);
            })
          }
        >
          <option value={WHOLE_TRIP}>Ganze Reise (nur gespeicherte)</option>
          {days.map((d) => (
            <option key={d.id} value={d.id} disabled={d.path.length === 0}>
              {d.label}
            </option>
          ))}
        </Select>
      </Field>
      <div
        role="group"
        aria-label="Kategorie"
        className="flex gap-2 overflow-x-auto pb-1 md:flex-wrap"
      >
        {[["", "Alle"], ...Object.entries(CATEGORIES)].map(([value, text]) => (
          <button
            key={value}
            type="button"
            aria-pressed={category === value}
            onClick={() => filtered(() => setCategory(value as Category | ""))}
            className="min-h-11 shrink-0 rounded-full border bg-card px-4 text-sm whitespace-nowrap aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
          >
            {text}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Bewertung">
          <Select
            value={minStars}
            onChange={(e) =>
              filtered(() => setMinStars(Number(e.target.value)))
            }
          >
            <option value={0}>alle</option>
            <option value={3}>ab 3 Sternen</option>
            <option value={4}>ab 4 Sternen</option>
            <option value={5}>5 Sterne</option>
          </Select>
        </Field>
        <Field label="Abstand zur Strecke">
          <Select
            value={withinM}
            onChange={(e) => filtered(() => setWithin(Number(e.target.value)))}
          >
            {DISTANCES_M.map((m) => (
              <option key={m} value={m}>
                bis {formatDistance(m)}
              </option>
            ))}
            <option value={0}>beliebig</option>
          </Select>
        </Field>
      </div>

      {day && (
        <div>
          <Button variant="outline" disabled={busy || !online} onClick={search}>
            {busy ? "Suche läuft …" : "Sehenswertes an der Strecke suchen"}
          </Button>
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
      {alert}
      {day && found && (
        <p role="status" className="text-sm text-muted-foreground">
          {found.hits.length === 1 ? "1 Fund" : `${found.hits.length} Funde`}{" "}
          {day.road ? "entlang der Strecke." : "um die Stationen des Tages."}
          {found.failed > 0 &&
            " Ein Teil der Strecke ließ sich nicht absuchen, bitte noch einmal suchen."}
        </p>
      )}

      {list.length === 0 ? (
        <EmptyState title="Noch nichts zu zeigen">
          <p>
            {all.length
              ? "Nichts passt zu den Filtern."
              : "Wähle einen Reisetag und suche an der Strecke."}
          </p>
        </EmptyState>
      ) : (
        <ul aria-label="Einträge" className="flex flex-col gap-2">
          {list.slice(0, shown).map((sight) => {
            const Icon = ICONS[categoryOf(sight.kind)];
            const best = nearestDay(sight.coordinates, day ? [day] : withPath);
            return (
              <li key={sight.key}>
                <button
                  type="button"
                  onClick={() => open(sight)}
                  className="flex w-full items-center gap-3 rounded-xl border bg-card p-2 text-left"
                >
                  <SightThumb
                    name={sight.name}
                    wikidata={sight.wikidata}
                    coordinates={sight.coordinates}
                    fallback={<Icon aria-hidden className="size-7" />}
                  />
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="font-display text-lg leading-tight break-words">
                      {sight.name}
                    </span>
                    <span className="text-sm text-muted-foreground">
                      {[
                        kindLabel(sight.kind),
                        best && `${formatDistance(best.distanceM)} zur Strecke`,
                        !day && best?.day.short,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                    <Stars rating={sight.rating} />
                  </span>
                  <ChevronRight
                    aria-hidden
                    className="size-5 shrink-0 text-muted-foreground"
                  />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {list.length > shown && (
        <Button variant="outline" onClick={() => setShown(shown + PAGE)}>
          Mehr anzeigen ({list.length - shown} weitere)
        </Button>
      )}
      {!!found?.hits.length && (
        <Checkbox
          label="Auch Kleinkram zeigen"
          checked={everything}
          onChange={(e) => filtered(() => setEverything(e.target.checked))}
        />
      )}
      <p className="text-xs text-muted-foreground">
        Sterne sind deine Wertung oder Claudes Einschätzung, keine
        Gästebewertungen. Fotos: Wikimedia Commons.{" "}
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
