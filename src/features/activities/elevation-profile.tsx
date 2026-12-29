"use client";

import { useState, type PointerEvent } from "react";
import { elevationProfile, nearestPoint } from "@/domain/elevation-profile";
import { formatDistance } from "@/domain/geo";
import type { TrackPoint } from "@/domain/gpx";

const WIDTH = 100;
const HEIGHT = 40;

const metres = (value: number) =>
  `${Math.round(value).toLocaleString("de-DE")} m`;

/** Höhe über der Strecke als Linie; die Werte stehen auch als Tabelle da. */
export function ElevationProfile({
  title,
  track,
}: {
  title: string;
  track: TrackPoint[];
}) {
  const [active, setActive] = useState<number>();
  const profile = elevationProfile(track);
  if (profile.length === 0) return null;

  const heights = profile.map((p) => p.elevationM);
  const low = Math.min(...heights);
  const high = Math.max(...heights);
  const length = profile[profile.length - 1].distanceM || 1;
  const x = (distance: number) => (distance / length) * WIDTH;
  const y = (height: number) =>
    HEIGHT - 2 - ((height - low) / (high - low || 1)) * (HEIGHT - 4);
  const line = profile
    .map((p) => `${x(p.distanceM).toFixed(2)},${y(p.elevationM).toFixed(2)}`)
    .join(" ");
  const point = active === undefined ? undefined : profile[active];
  // Gleichmäßig verteilte Stützstellen für die Tabelle.
  const rows = [
    ...new Set(
      Array.from({ length: 11 }, (_, i) =>
        nearestPoint(profile, (length * i) / 10),
      ),
    ),
  ];

  function move(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    setActive(
      nearestPoint(profile, ((event.clientX - box.left) / box.width) * length),
    );
  }

  return (
    <figure className="w-full max-w-xl text-sm">
      <figcaption className="text-muted-foreground">
        Höhenprofil: {metres(low)} bis {metres(high)}
      </figcaption>
      <div
        className="relative h-28 touch-pan-y"
        onPointerDown={move}
        onPointerMove={move}
        onPointerLeave={() => setActive(undefined)}
      >
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          preserveAspectRatio="none"
          className="size-full"
          role="img"
          aria-label={`Höhenprofil ${title}`}
        >
          <polygon
            points={`0,${HEIGHT} ${line} ${x(length)},${HEIGHT}`}
            className="fill-primary/10"
          />
          <polyline
            points={line}
            fill="none"
            className="stroke-primary"
            strokeWidth={2}
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {point && (
          <>
            <div
              className="pointer-events-none absolute inset-y-0 w-px bg-border"
              style={{ left: `${x(point.distanceM)}%` }}
            />
            <div
              className="pointer-events-none absolute size-2 -translate-1/2 rounded-full bg-primary ring-2 ring-card"
              style={{
                left: `${x(point.distanceM)}%`,
                top: `${(y(point.elevationM) / HEIGHT) * 100}%`,
              }}
            />
          </>
        )}
      </div>
      <p className="flex justify-between gap-2 text-muted-foreground">
        <span>0 km</span>
        <span className="text-foreground" aria-live="polite">
          {point &&
            `${formatDistance(point.distanceM)}: ${metres(point.elevationM)}`}
        </span>
        <span>{formatDistance(length)}</span>
      </p>
      <details>
        <summary className="cursor-pointer">Höhen als Tabelle</summary>
        <table className="mt-1">
          <thead>
            <tr className="text-left">
              <th className="pr-4 font-medium">Strecke</th>
              <th className="font-medium">Höhe</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((i) => (
              <tr key={i}>
                <td className="pr-4">{formatDistance(profile[i].distanceM)}</td>
                <td>{metres(profile[i].elevationM)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
