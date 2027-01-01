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
function usePhotos(wikidata: string | null, coordinates: Coordinates | null) {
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

  return { box, photos };
}

interface Props {
  name: string;
  wikidata: string | null;
  coordinates: Coordinates | null;
}

const altOf = (name: string, photo: SightPhoto) =>
  photo.nearby ? `Aus der Umgebung von ${name}` : name;

/** Kleines Bild für die Liste; ohne Foto das Zeichen der Kategorie. */
export function SightThumb({
  name,
  wikidata,
  coordinates,
  fallback,
}: Props & { fallback: React.ReactNode }) {
  const { box, photos } = usePhotos(wikidata, coordinates);
  const photo = Array.isArray(photos) ? photos[0] : undefined;
  return (
    <div
      ref={box}
      className="relative flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-accent text-muted-foreground"
    >
      {photo ? (
        <>
          <img
            src={photo.url}
            alt={altOf(name, photo)}
            loading="lazy"
            className="size-full object-cover"
          />
          {photo.nearby && (
            <span className="absolute inset-x-0 bottom-0 bg-black/60 text-center text-[10px] text-white">
              Umgebung
            </span>
          )}
        </>
      ) : (
        fallback
      )}
    </div>
  );
}

/** Große Bilder mit Urheber und Lizenz für die Detailansicht. */
export function SightPhotos({ name, wikidata, coordinates }: Props) {
  const { box, photos } = usePhotos(wikidata, coordinates);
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
          <ul className="flex snap-x gap-2 overflow-x-auto">
            {photos.map((photo) => (
              <li
                key={photo.url}
                className="w-full max-w-md shrink-0 snap-start"
              >
                <a href={photo.page} target="_blank" rel="noopener noreferrer">
                  <img
                    src={photo.url}
                    alt={altOf(name, photo)}
                    className="h-52 w-full rounded-xl object-cover"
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
