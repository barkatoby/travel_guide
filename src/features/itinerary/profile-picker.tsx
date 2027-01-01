"use client";

import { Leaf, Mountain, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  PROFILE_LABELS,
  ROUTE_PROFILES,
  type ProfileInfo,
  type RouteProfile,
} from "@/domain/route-profile";

const ICONS = { fast: Zap, eco: Leaf, scenic: Mountain };

/** Drei Piktogramme; das gewählte ist hervorgehoben. */
export function ProfilePicker({
  label,
  value,
  disabled,
  onChange,
}: {
  label: string;
  value: RouteProfile;
  disabled: boolean;
  onChange: (profile: RouteProfile) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="grid max-w-sm grid-cols-3 gap-1.5"
    >
      {ROUTE_PROFILES.map((profile) => {
        const Icon = ICONS[profile];
        const chosen = profile === value;
        return (
          <Button
            key={profile}
            className="px-1"
            variant={chosen ? "default" : "outline"}
            aria-pressed={chosen}
            disabled={disabled}
            onClick={() => !chosen && onChange(profile)}
          >
            <Icon aria-hidden />
            {PROFILE_LABELS[profile]}
          </Button>
        );
      })}
    </div>
  );
}

/** Was für die gewählte Route spricht, in einer Zeile. */
export function profileSummary(profile: RouteProfile, info: ProfileInfo) {
  if (info.long) {
    return info.maxKmh
      ? `Lange Etappe: mit höchstens ${info.maxKmh} km/h gerechnet, ohne Varianten.`
      : "Lange Etappe: schnellste Route, ohne Varianten.";
  }
  if (profile === "eco") {
    const parts = [
      info.savedPercent &&
        `geschätzt ${info.savedPercent} % weniger Verbrauch als die schnellste Fahrt`,
      info.maxKmh && `mit höchstens ${info.maxKmh} km/h gerechnet`,
    ].filter(Boolean);
    return parts.length
      ? `Sparsam: ${parts.join(", ")}.`
      : "Sparsam: Die schnellste Route ist schon die sparsamste.";
  }
  const parts = [
    info.water !== undefined && `${info.water} % am Wasser`,
    info.forest !== undefined && `${info.forest} % im Wald`,
    !!info.viewpoints &&
      (info.viewpoints === 1
        ? "1 Aussichtspunkt"
        : `${info.viewpoints} Aussichtspunkte`),
    info.highlights && `vorbei an ${info.highlights.join(", ")}`,
  ].filter(Boolean);
  return [
    parts.length ? `Schön: ${parts.join(", ")}.` : "Schön gerechnet.",
    info.unrated && "Wasser und Wald ließen sich nicht prüfen.",
  ]
    .filter(Boolean)
    .join(" ");
}
