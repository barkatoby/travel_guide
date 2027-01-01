"use client";

/* eslint-disable @next/next/no-img-element -- Fremde Bilder, direkt von Wikimedia. */
import { useEffect, useRef, useState } from "react";
import type { Coordinates } from "@/domain/places";
import { sightPhotos, type SightPhoto } from "@/services/discovery/wikimedia";

const cache = new Map<string, Promise<SightPhoto[]>>();

function load(wikidata: string | null, at: Coordinates | null) {
  const key = `${wikidata}|${at?.lat},${at?.lng}`;
  let photos = cache.get(key);
  if (!photos) {
    photos = sightPhotos(wikidata, at);
    cache.set(key, photos);
    // Ein Ausfall soll beim nächsten Mal neu versucht werden.
    photos.catch(() => cache.delete(key));
  }
  return photos;
}

/** Lädt erst, wenn der Eintrag sichtbar wird. */
export function SightPhotos({
  name,
  wikidata,
  coordinates,
}: {
  name: string;
  wikidata: string | null;
  coordinates: Coordinates | null;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [photos, setPhotos] = useState<SightPhoto[] | "failed" | null>(null);
  const lat = coordinates?.lat;
  const lng = coordinates?.lng;

  useEffect(() => {
    if (!box.current) return;
    let current = true;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        const at = lat !== undefined && lng !== undefined ? { lat, lng } : null;
        load(wikidata, at).then(
          (found) => current && setPhotos(found),
          () => current && setPhotos("failed"),
        );
      },
      { rootMargin: "300px" },
    );
    observer.observe(box.current);
    return () => {
      current = false;
      observer.disconnect();
    };
  }, [wikidata, lat, lng]);

  return (
    <div ref={box} className="min-h-6">
      {photos === "failed" ? (
        <p className="text-sm text-muted-foreground">
          Fotos gerade nicht erreichbar.
        </p>
      ) : photos?.length === 0 ? (
        <p className="text-sm text-muted-foreground">Kein freies Foto.</p>
      ) : (
        photos && (
          <ul className="flex gap-2 overflow-x-auto">
            {photos.map((photo) => (
              <li key={photo.url} className="w-64 shrink-0">
                <a href={photo.page} target="_blank" rel="noopener noreferrer">
                  <img
                    src={photo.url}
                    alt={photo.nearby ? `Aus der Umgebung von ${name}` : name}
                    loading="lazy"
                    className="h-40 w-full rounded-lg object-cover"
                  />
                </a>
                <p className="mt-1 text-xs break-words text-muted-foreground">
                  {[
                    photo.nearby && "Aus der Umgebung",
                    photo.author || "Wikimedia Commons",
                    photo.license,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </li>
            ))}
          </ul>
        )
      )}
    </div>
  );
}
