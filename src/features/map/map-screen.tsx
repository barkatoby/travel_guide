"use client";

import { LocateFixed, SlidersHorizontal, X } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Checkbox, Field, Select } from "@/components/field";
import { NavigationLinks } from "@/components/navigation-links";
import { ErrorState, Loading } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { canOnTrip } from "@/domain/trip-permissions";
import { distanceMeters, formatDistance, type Bounds } from "@/domain/geo";
import { formatCoordinates, type Coordinates } from "@/domain/places";
import { useUser } from "@/features/auth/session";
import { RouteAttribution } from "@/features/itinerary/route-attribution";
import { useRouteUpdates } from "@/features/itinerary/use-route-updates";
import { DownloadCard } from "@/features/offline-maps/download-card";
import { useQuery } from "@/lib/use-query";
import { listCategories, listPlaces } from "@/services/data/places";
import { listRoutes } from "@/services/data/routes";
import { getTripDistances } from "@/services/data/trip-distances";
import { listTrips } from "@/services/data/trips";
import { MapCanvas } from "./map-canvas";
import {
  CATEGORY_COLORS,
  dayLines,
  FALLBACK_COLOR,
  LINE_LABELS,
  NO_CATEGORY,
  visibleLines,
  visiblePlaces,
  type LineLayer,
} from "./map-data";

const LIST_LIMIT = 100;

async function loadMapData(userId: string) {
  const [places, categories, trips, routes] = await Promise.all([
    listPlaces(userId),
    listCategories(),
    listTrips(userId),
    listRoutes(),
  ]);
  const plans = await Promise.all(
    trips.map(async (t) => {
      const { distances, driven, transfers } = await getTripDistances(
        userId,
        t.id,
      );
      return { tripId: t.id, distances, driven, transfers };
    }),
  );
  const keys = new Map(categories.map((c) => [c.id, c.key]));
  const mapped = places.map((p) => ({
    ...p,
    categoryKey: keys.get(p.category_id ?? "") ?? null,
  }));
  return {
    places: mapped,
    categories,
    trips,
    routes,
    plans,
    days: plans.flatMap((p) => dayLines(p.distances, p.tripId)),
    transfers: plans.flatMap((p) =>
      p.transfers.map(({ path }) => ({ tripId: p.tripId, path })),
    ),
    driven: plans.flatMap((p) =>
      p.driven.map(({ path, meters, info }) => ({
        tripId: p.tripId,
        path,
        meters,
        ferries: info?.ferries,
      })),
    ),
  };
}

export function MapScreen() {
  const user = useUser();
  const params = useSearchParams();
  const data = useQuery(`map:${user.id}`, () => loadMapData(user.id));

  const [tripId, setTripId] = useState(params.get("reise") ?? "");
  const [selectedId, setSelectedId] = useState(params.get("ort"));
  const [hidden, setHidden] = useState<string[]>([]);
  const [layers, setLayers] = useState<LineLayer[]>([
    "days",
    "transfer",
    "planned",
    "alternative",
    "actual",
  ]);
  const [showFilters, setShowFilters] = useState(false);
  const [text, setText] = useState("");
  const [radiusKm, setRadiusKm] = useState<number | null>(null);
  const [origin, setOrigin] = useState<"map" | "me">("map");
  const [mapCenter, setMapCenter] = useState<Coordinates | null>(null);
  const [position, setPosition] = useState<Coordinates | null>(null);
  const [bounds, setBounds] = useState<Bounds | null>(null);
  const [region, setRegion] = useState<Bounds | null>(null);
  const [positionError, setPositionError] = useState<string | null>(null);

  // Ohne Umkreissuche darf das Verschieben die Liste nicht umsortieren.
  const center =
    origin === "me" && position ? position : radiusKm ? mapCenter : null;
  const places = useMemo(
    () =>
      visiblePlaces(data.data?.places ?? [], {
        tripId,
        hiddenCategories: hidden,
        text,
        radiusKm,
        center,
      }),
    [data.data, tripId, hidden, text, radiusKm, center],
  );
  const lines = useMemo(
    () =>
      data.data
        ? visibleLines(
            data.data.days,
            data.data.routes,
            tripId,
            layers,
            data.data.driven,
            data.data.transfers,
          )
        : [],
    [data.data, tripId, layers],
  );

  // Bei nur einer Reise auch ohne Auswahl, sonst bliebe es bei Luftlinien.
  const trips = data.data?.trips ?? [];
  const routed = tripId
    ? trips.find((t) => t.id === tripId)
    : trips.length === 1
      ? trips[0]
      : undefined;
  const plan = data.data?.plans.find((p) => p.tripId === routed?.id);
  useRouteUpdates(
    routed?.id ?? "",
    plan?.distances,
    !!routed && canOnTrip(routed.role, "trip:edit-content"),
    plan?.driven,
    plan?.transfers,
  );

  if (data.error && !data.data) {
    return <ErrorState error={data.error} onRetry={data.reload} />;
  }
  if (!data.data) return <Loading />;
  const { categories } = data.data;
  const selected = places.find((p) => p.id === selectedId);
  const unlocated = data.data.places.filter((p) => !p.coordinates).length;
  const sum = (included: typeof lines) =>
    included.reduce((meters, line) => meters + line.meters, 0);
  // Überfahrten sind keine Fahrstrecke und zählen nicht mit.
  const total = sum(
    lines.filter((l) => l.layer === "days" || l.layer === "planned"),
  );
  const drivenTotal = sum(lines.filter((l) => l.layer === "actual"));

  function locate() {
    setPositionError(null);
    if (!navigator.geolocation) {
      setPositionError("Dieses Gerät liefert keinen Standort.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setPosition({ lat: coords.latitude, lng: coords.longitude });
        setOrigin("me");
      },
      (error) =>
        setPositionError(
          error.code === error.PERMISSION_DENIED
            ? "Der Standort ist nicht freigegeben. Du kannst ihn in den Einstellungen des Browsers erlauben."
            : "Der Standort lässt sich gerade nicht bestimmen.",
        ),
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  const toggle = <T,>(list: T[], value: T) =>
    list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

  const active = [tripId, radiusKm, hidden.length].filter(Boolean).length;

  return (
    <>
      <h1 className="sr-only">Karte</h1>
      {positionError && (
        <p role="alert" className="text-destructive">
          {positionError}
        </p>
      )}

      <search className="-mt-3 flex flex-col gap-3">
        <div className="flex items-end gap-2">
          <Field label="Ort suchen" className="min-w-0 flex-1">
            <Input
              type="search"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </Field>
          <Button
            variant="outline"
            aria-expanded={showFilters}
            onClick={() => setShowFilters(!showFilters)}
          >
            <SlidersHorizontal aria-hidden />
            Filter{active > 0 && ` (${active})`}
          </Button>
        </div>
        <div
          hidden={!showFilters}
          className={showFilters ? "grid grid-cols-2 gap-3 lg:grid-cols-4" : ""}
        >
          <Field label="Reise">
            <Select value={tripId} onChange={(e) => setTripId(e.target.value)}>
              <option value="">Alle</option>
              {trips.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Umkreis">
            <Select
              value={radiusKm ?? ""}
              onChange={(e) => setRadiusKm(Number(e.target.value) || null)}
            >
              <option value="">Überall</option>
              {[5, 25, 100, 300].map((km) => (
                <option key={km} value={km}>
                  {km} km
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Entfernung ab">
            <Select
              value={position ? origin : "map"}
              onChange={(e) => setOrigin(e.target.value as "map" | "me")}
            >
              <option value="map">Kartenmitte</option>
              <option value="me" disabled={!position}>
                Meinem Standort
              </option>
            </Select>
          </Field>
          <details className="col-span-full rounded-xl border bg-card px-4 py-2">
            <summary className="cursor-pointer py-2 font-medium">
              Ebenen
            </summary>
            <div className="grid gap-x-6 sm:grid-cols-2">
              <fieldset>
                <legend className="text-sm text-muted-foreground">
                  Kategorien
                </legend>
                {[
                  ...categories,
                  { id: NO_CATEGORY, label: "Ohne Kategorie", key: "" },
                ].map((c) => (
                  <div key={c.id} className="flex items-center gap-2">
                    <span
                      aria-hidden
                      className="size-3 shrink-0 rounded-full"
                      style={{
                        background: CATEGORY_COLORS[c.key] ?? FALLBACK_COLOR,
                      }}
                    />
                    <Checkbox
                      label={c.label}
                      checked={!hidden.includes(c.id)}
                      onChange={() => setHidden((h) => toggle(h, c.id))}
                    />
                  </div>
                ))}
              </fieldset>
              <fieldset>
                <legend className="text-sm text-muted-foreground">
                  Linien
                </legend>
                {(Object.keys(LINE_LABELS) as LineLayer[]).map((layer) => (
                  <Checkbox
                    key={layer}
                    label={LINE_LABELS[layer]}
                    checked={layers.includes(layer)}
                    onChange={() => setLayers((l) => toggle(l, layer))}
                  />
                ))}
              </fieldset>
            </div>
          </details>
        </div>
      </search>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-3">
          <div className="relative">
            <MapCanvas
              heightClass="h-[calc(100dvh-16rem)] min-h-80"
              places={places}
              lines={lines}
              selectedId={selectedId}
              position={position}
              fitKey={[tripId, position?.lat, position?.lng].join("|")}
              onSelect={setSelectedId}
              onCenter={setMapCenter}
              onBounds={setBounds}
            />
            <Button
              size="icon"
              variant="secondary"
              aria-label="Mein Standort"
              className="absolute right-3 bottom-10 rounded-full shadow-lg"
              onClick={locate}
            >
              <LocateFixed aria-hidden />
            </Button>
          </div>
          {region ? (
            <DownloadCard
              request={{ kind: "region", bounds: region }}
              onClose={() => setRegion(null)}
            />
          ) : (
            <Button
              variant="outline"
              className="self-start"
              disabled={!bounds}
              onClick={() => setRegion(bounds)}
            >
              Ausschnitt offline speichern
            </Button>
          )}
          {lines.length > 0 && (
            <p className="text-sm text-muted-foreground">
              Angezeigte Linien zusammen: {formatDistance(total)}.
              {drivenTotal > 0 && ` Gefahren: ${formatDistance(drivenTotal)}.`}
              {lines.some((l) => l.layer === "days") &&
                " Etappen ohne Route sind Luftlinien, die Fahrstrecke ist länger."}
            </p>
          )}
          {lines.some((l) => l.layer === "planned" || l.layer === "actual") && (
            <RouteAttribution />
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-3">
          {selected && (
            <section
              aria-label="Ausgewählter Ort"
              className="rounded-xl border border-l-4 border-l-signal bg-card p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <h2 className="text-xl break-words">{selected.name}</h2>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Auswahl schließen"
                  onClick={() => setSelectedId(null)}
                >
                  <X aria-hidden />
                </Button>
              </div>
              <p className="text-sm text-muted-foreground">
                {[selected.categoryLabel, selected.address]
                  .filter(Boolean)
                  .join(", ")}
              </p>
              <p className="text-sm">
                {formatCoordinates(selected.coordinates)}
                {position &&
                  `, ${formatDistance(distanceMeters(position, selected.coordinates))} entfernt (Luftlinie)`}
              </p>
              {selected.description && (
                <p className="mt-2 line-clamp-4 text-sm">
                  {selected.description}
                </p>
              )}
              <p className="mt-2">
                <Link href={`/orte/${selected.id}`} className="underline">
                  Alle Details
                </Link>
              </p>
              <NavigationLinks to={selected.coordinates} />
            </section>
          )}
          <p role="status" className="text-sm text-muted-foreground">
            {places.length === 1 ? "1 Ort" : `${places.length} Orte`} auf der
            Karte
            {unlocated > 0 && `. ${unlocated} ohne Koordinaten fehlen hier.`}
          </p>
          <ul
            aria-label="Orte auf der Karte"
            className="max-h-[60dvh] divide-y overflow-y-auto rounded-xl border bg-card empty:hidden"
          >
            {places.slice(0, LIST_LIMIT).map((place) => (
              <li key={place.id}>
                <button
                  type="button"
                  aria-pressed={place.id === selectedId}
                  onClick={() => setSelectedId(place.id)}
                  className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 p-3 text-left hover:bg-accent aria-pressed:bg-accent"
                >
                  <span className="min-w-0 break-words">{place.name}</span>
                  {center && (
                    <span className="shrink-0 text-sm text-muted-foreground">
                      {formatDistance(
                        distanceMeters(center, place.coordinates),
                      )}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
          {places.length > LIST_LIMIT && (
            <p className="text-sm text-muted-foreground">
              Die Liste zeigt die ersten {LIST_LIMIT}. Grenze sie mit Suche oder
              Umkreis ein.
            </p>
          )}
        </div>
      </div>
    </>
  );
}
