"use client";

import { ChevronRight, ExternalLink } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { formatDistance, pathLength } from "@/domain/geo";
import { formatDuration } from "@/domain/gpx";
import type { Coordinates } from "@/domain/places";
import { kindLabel, type Sight } from "@/domain/sights";
import { MapCanvas } from "@/features/map/map-canvas";
import { formatDate } from "@/lib/format";
import type { DiscoverDay, SavedDetails } from "@/services/data/discover";
import { wikipediaUrl } from "@/services/discovery/wikimedia";
import { requestRoute } from "@/services/routing/client";
import { SightPhotos } from "./sight-photos";
import { StarInput } from "./stars";

export interface Best {
  day: DiscoverDay;
  distanceM: number;
  nearest: Coordinates;
}

const row =
  "flex min-h-11 w-full items-center justify-between gap-2 border-b py-2 text-left";

function External({ href, label }: { href: string; label: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={row}>
      {label}
      <ExternalLink aria-hidden className="size-4 shrink-0" />
    </a>
  );
}

/** Ein Eintrag mit allem, was in der Liste keinen Platz hat. */
export function SightDetail({
  sight,
  details,
  best,
  tripId,
  day,
  canEdit,
  online,
  busy,
  onRate,
  onAddToDay,
  onKeep,
}: {
  sight: Sight;
  details: SavedDetails | null;
  best: Best | null;
  tripId: string;
  /** Der gewählte Reisetag, ohne Auswahl der nächstgelegene. */
  day: DiscoverDay | null;
  canEdit: boolean;
  online: boolean;
  busy: boolean;
  onRate: (stars: number) => void;
  onAddToDay: (dayId: string) => void;
  onKeep: () => void;
}) {
  const [map, setMap] = useState(false);
  const [drive, setDrive] = useState<string | null>(null);
  const place = details?.place ?? null;
  const activity = details?.activity ?? null;
  const at = sight.coordinates;
  const article = wikipediaUrl(sight.wikipedia);
  const website = place?.website || sight.found?.website || "";
  const evidence = (details?.sources ?? []).filter((s) =>
    s.supported_fields?.includes("research_summary"),
  );
  // Nie ohne Quelle (Entwurf „Orte finden“).
  const summary = evidence.length ? place?.research_summary : null;
  const rateable = !!place || (!!sight.found && canEdit);

  async function calculate() {
    if (!best || !at) return;
    setDrive("Fahrweg wird berechnet …");
    try {
      const route = await requestRoute({
        points: [best.nearest, at],
        avoidFerries: false,
      });
      setDrive(
        `Von der Strecke hin: ${formatDistance(route.distanceM)}, ca. ${formatDuration(route.durationS)}${route.hasFerry ? ", mit Fähre" : ""}. Zurück etwa noch einmal so viel.`,
      );
    } catch (e) {
      setDrive((e as Error).message);
    }
  }

  return (
    <article className="flex flex-col gap-4">
      <SightPhotos
        name={sight.name}
        wikidata={sight.wikidata}
        coordinates={at}
      />
      <div>
        <h2 className="font-display text-2xl break-words">{sight.name}</h2>
        <p className="text-sm text-muted-foreground">
          {[
            kindLabel(sight.kind),
            activity?.difficulty,
            activity?.duration_s && formatDuration(activity.duration_s),
            best &&
              `${formatDistance(best.distanceM)} Luftlinie zur Strecke (${best.day.short})`,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
        {rateable && (
          <StarInput rating={sight.rating} disabled={busy} onRate={onRate} />
        )}
      </div>
      {place?.description && (
        <p className="max-w-prose whitespace-pre-line">{place.description}</p>
      )}
      {summary && (
        <section className="flex max-w-prose flex-col gap-1">
          <h3 className="font-medium">Einschätzung aus dem Netz</h3>
          <p className="whitespace-pre-line">{summary}</p>
          <p className="text-sm text-muted-foreground">
            {[
              place?.research_rating &&
                `Claude: ${place.research_rating} von 5 Sternen`,
              place?.researched_at &&
                `Stand ${formatDate(place.researched_at)}`,
            ]
              .filter(Boolean)
              .join(", ")}
          </p>
        </section>
      )}
      <div className="flex max-w-md flex-col gap-2">
        {canEdit && day && (place || sight.found) && (
          <Button
            disabled={busy || sight.dayId === day.id}
            onClick={() => onAddToDay(day.id)}
          >
            {sight.dayId === day.id
              ? `Steht an ${day.short}`
              : `Zu ${day.short} hinzufügen`}
          </Button>
        )}
        {canEdit && sight.found && (
          <Button variant="outline" disabled={busy} onClick={onKeep}>
            Vormerken
          </Button>
        )}
        {at && (
          <Button
            variant="outline"
            aria-expanded={map}
            onClick={() => setMap(!map)}
          >
            {map ? "Karte ausblenden" : "Auf Karte zeigen"}
          </Button>
        )}
      </div>
      {map && at && (
        <MapCanvas
          places={[
            {
              id: sight.key,
              name: sight.name,
              categoryKey: "sight",
              category_id: null,
              coordinates: at,
              description: null,
              address: null,
              trips: [],
            },
          ]}
          lines={
            best && best.day.path.length > 1
              ? [
                  {
                    layer: best.day.road ? "planned" : "days",
                    path: best.day.path,
                    meters: pathLength(best.day.path),
                  },
                ]
              : []
          }
          selectedId={sight.key}
          position={null}
          fitKey={sight.key}
          onSelect={() => {}}
          onCenter={() => {}}
          heightClass="h-72"
        />
      )}
      <div className="max-w-md">
        {best && at && (
          <button
            type="button"
            className={row}
            disabled={!online}
            onClick={calculate}
          >
            Fahrweg berechnen
            <ChevronRight aria-hidden className="size-4 shrink-0" />
          </button>
        )}
        {drive && (
          <p role="status" className="py-2 text-sm">
            {drive}
          </p>
        )}
        {at && (
          <External
            href={`https://www.google.com/maps/search/?api=1&query=${at.lat},${at.lng}`}
            label="Google Maps"
          />
        )}
        {article && <External href={article} label="Wikipedia" />}
        {/^https?:\/\//.test(website) && (
          <External href={website} label="Website" />
        )}
        {evidence.map((source) => (
          <External
            key={source.id}
            href={source.url}
            label={`Quelle: ${source.publisher || new URL(source.url).hostname}`}
          />
        ))}
        {place && (
          <Link href={`/orte/${place.id}`} className={row}>
            Zum Ort
            <ChevronRight aria-hidden className="size-4 shrink-0" />
          </Link>
        )}
        {activity && (
          <Link href={`/reisen/${tripId}/aktivitaeten`} className={row}>
            Zu den Aktivitäten
            <ChevronRight aria-hidden className="size-4 shrink-0" />
          </Link>
        )}
      </div>
    </article>
  );
}
