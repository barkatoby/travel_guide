"use client";

import { useRef, useState } from "react";
import { Field, Select } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  findSame,
  RADII_KM,
  SEARCH_KINDS,
  type NearbyHit,
  type SearchKind,
} from "@/domain/discovery";
import { formatDistance } from "@/domain/geo";
import type { Coordinates } from "@/domain/places";
import { useUser } from "@/features/auth/session";
import { MapCanvas } from "@/features/map/map-canvas";
import { useOnline } from "@/features/offline/use-sync-status";
import { useQuery } from "@/lib/use-query";
import { knownInTrip, saveHit } from "@/services/data/discovery";
import type { Category, Place } from "@/services/data/places";
import { requestAddresses, requestNearby } from "@/services/routing/client";
import type { AddressHit } from "@/services/routing/types";
import { PortalLinks } from "./portal-links";

const ADDRESS = "address";

interface Result {
  kind: SearchKind;
  center: Coordinates;
  hits: NearbyHit[];
  truncated: boolean;
}

/** Orte einer Art rund um einen Punkt suchen und in der Reise vormerken. */
export function NearbySearch({
  tripId,
  places,
  categories,
  onSaved,
}: {
  tripId: string;
  /** Orte der Reise. */
  places: Place[];
  categories: Category[];
  onSaved: () => void;
}) {
  const user = useUser();
  const online = useOnline();
  const [open, setOpen] = useState(false);
  const located = places.filter((p) => p.coordinates);
  const [from, setFrom] = useState("");
  const [address, setAddress] = useState<AddressHit | null>(null);
  const [kind, setKind] = useState<SearchKind>("camping");
  const [radiusKm, setRadius] = useState<number>(RADII_KM[1]);
  const [result, setResult] = useState<Result | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const saving = useRef(new Set<NearbyHit>());
  const [pending, setPending] = useState<NearbyHit[]>([]);
  const known = useQuery(`known:${tripId}`, () => knownInTrip(user.id, tripId));

  const chosen = from || located[0]?.id || ADDRESS;
  const center =
    chosen === ADDRESS
      ? address?.coordinates
      : located.find((p) => p.id === chosen)?.coordinates;
  const categoryOf = (searched: SearchKind) =>
    categories.find((c) => c.key === SEARCH_KINDS[searched].categoryKey);

  async function search() {
    if (!center) return;
    setBusy(true);
    setError(null);
    try {
      const found = await requestNearby({ kind, center, radiusKm });
      setResult({ kind, center, ...found });
      setSelected(null);
    } catch (e) {
      setResult(null);
      setError((e as Error).message);
    }
    setBusy(false);
  }

  async function keep(hit: NearbyHit, searched: SearchKind) {
    // Ein zweiter Tipp, während gespeichert wird, legt nichts doppelt an.
    if (saving.current.has(hit)) return;
    saving.current.add(hit);
    setPending([...saving.current]);
    setError(null);
    try {
      await saveHit(user.id, tripId, hit, categoryOf(searched)?.id ?? null);
      known.reload();
      onSaved();
    } catch (e) {
      saving.current.delete(hit);
      setPending([...saving.current]);
      setError((e as Error).message);
    }
  }

  return (
    <section className="flex flex-col gap-3">
      <div>
        <Button
          variant="outline"
          aria-expanded={open}
          disabled={!online && !open}
          onClick={() => setOpen(!open)}
        >
          Orte in der Nähe finden
        </Button>
        {!online && (
          <p className="mt-1 text-xs text-muted-foreground">
            Die Suche braucht eine Verbindung.
          </p>
        )}
      </div>
      {open && (
        <div className="flex flex-col gap-3 rounded-xl border bg-card p-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Mittelpunkt">
              <Select value={chosen} onChange={(e) => setFrom(e.target.value)}>
                {located.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
                <option value={ADDRESS}>Adresse suchen …</option>
              </Select>
            </Field>
            <Field label="Art">
              <Select
                value={kind}
                onChange={(e) => setKind(e.target.value as SearchKind)}
              >
                {Object.entries(SEARCH_KINDS).map(([key, value]) => (
                  <option key={key} value={key}>
                    {value.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Umkreis">
              <Select
                value={radiusKm}
                onChange={(e) => setRadius(Number(e.target.value))}
              >
                {RADII_KM.map((km) => (
                  <option key={km} value={km}>
                    {km} km
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          {chosen === ADDRESS && (
            <CenterAddress
              chosen={address}
              onChoose={(hit) => {
                setFrom(ADDRESS);
                setAddress(hit);
              }}
            />
          )}
          <div>
            <Button disabled={!center || !online || busy} onClick={search}>
              {busy ? "Suche läuft …" : "Suchen"}
            </Button>
          </div>
          {error && (
            <p role="alert" className="text-destructive">
              {error}
            </p>
          )}
          {result && (
            <>
              <p role="status" className="text-sm text-muted-foreground">
                {result.hits.length === 0
                  ? "Keine Treffer."
                  : `${result.hits.length} Treffer, Entfernung als Luftlinie.`}
                {result.truncated &&
                  " Es gibt mehr, ein kleinerer Umkreis zeigt sie genauer."}
              </p>
              {result.kind === "camping" && result.hits.length > 0 && (
                <p className="text-sm">
                  Aus OpenStreetMap. Ob Übernachten erlaubt ist, vor Ort und
                  beim Betreiber prüfen.
                </p>
              )}
              {result.hits.length > 0 && (
                <>
                  <MapCanvas
                    places={result.hits.map((hit, i) => ({
                      id: String(i),
                      name: hit.name,
                      categoryKey: SEARCH_KINDS[result.kind].categoryKey,
                      category_id: null,
                      coordinates: hit.coordinates,
                      description: null,
                      address: hit.address,
                      trips: [],
                    }))}
                    lines={[]}
                    selectedId={selected}
                    position={null}
                    fitKey={`${result.kind}|${result.center.lat},${result.center.lng}|${result.hits.length}`}
                    onSelect={setSelected}
                    onCenter={() => {}}
                    heightClass="h-64"
                  />
                  <ul aria-label="Treffer in der Nähe" className="divide-y">
                    {result.hits.map((hit, i) => (
                      <li
                        key={i}
                        className={`flex flex-wrap items-start justify-between gap-2 py-2 ${selected === String(i) ? "bg-accent" : ""}`}
                      >
                        <div className="min-w-0 flex-1 basis-56">
                          <p className="font-medium break-words">{hit.name}</p>
                          <p className="text-sm text-muted-foreground">
                            {formatDistance(hit.distanceM)}
                            {hit.address && `, ${hit.address}`}
                          </p>
                          {hit.website && (
                            <a
                              href={hit.website}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-sm break-all underline"
                            >
                              {hit.website}
                            </a>
                          )}
                          <PortalLinks
                            place={hit}
                            categoryKey={SEARCH_KINDS[result.kind].categoryKey}
                          />
                        </div>
                        {findSame(
                          {
                            name: hit.name,
                            coordinates: hit.coordinates,
                            sourceUrls: hit.sourceUrl ? [hit.sourceUrl] : [],
                          },
                          known.data ?? [],
                        ) ? (
                          <span className="text-sm">Schon vorgemerkt</span>
                        ) : (
                          <Button
                            variant="outline"
                            disabled={!known.data || pending.includes(hit)}
                            onClick={() => keep(hit, result.kind)}
                          >
                            Vormerken
                          </Button>
                        )}
                      </li>
                    ))}
                  </ul>
                </>
              )}
              <p className="text-xs text-muted-foreground">
                <a href="https://www.geoapify.com/" className="underline">
                  Powered by Geoapify
                </a>
                , ©{" "}
                <a
                  href="https://www.openstreetmap.org/copyright"
                  className="underline"
                >
                  OpenStreetMap
                </a>
              </p>
            </>
          )}
        </div>
      )}
    </section>
  );
}

function CenterAddress({
  chosen,
  onChoose,
}: {
  chosen: AddressHit | null;
  onChoose: (hit: AddressHit | null) => void;
}) {
  const [text, setText] = useState("");
  const [hits, setHits] = useState<AddressHit[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function find() {
    setError(null);
    try {
      setHits(await requestAddresses(text.trim()));
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-end gap-2">
        <Field label="Adresse oder Ort" className="flex-1">
          <Input
            type="search"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setHits(null);
              onChoose(null);
            }}
            onKeyDown={(e) => e.key === "Enter" && find()}
          />
        </Field>
        <Button
          variant="outline"
          disabled={text.trim().length < 3}
          onClick={find}
        >
          Adresse finden
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {chosen ? (
        <p className="text-sm">Mittelpunkt: {chosen.address || chosen.name}</p>
      ) : (
        hits && (
          <ul aria-label="Adressen" className="rounded-lg border">
            {hits.length === 0 && (
              <li className="p-2 text-sm">Keine Treffer.</li>
            )}
            {hits.map((hit, i) => (
              <li key={i} className="border-b last:border-b-0">
                <button
                  type="button"
                  className="block w-full px-3 py-2 text-left text-sm hover:bg-accent"
                  onClick={() => onChoose(hit)}
                >
                  {hit.address || hit.name}
                </button>
              </li>
            ))}
          </ul>
        )
      )}
    </div>
  );
}
