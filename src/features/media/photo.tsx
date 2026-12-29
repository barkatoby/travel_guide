"use client";

import { useEffect, useState } from "react";
import { photoBlob, type Photo } from "@/services/data/media";

/** Ein gespeichertes Foto, oder ein Hinweis, warum es fehlt. */
export function PhotoImage({
  photo,
  alt,
  className,
}: {
  photo: Photo;
  alt: string;
  className?: string;
}) {
  const [url, setUrl] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    let current = true;
    let created: string | null = null;
    photoBlob(photo).then((blob) => {
      if (!current) return;
      created = blob ? URL.createObjectURL(blob) : null;
      setUrl(created);
    });
    return () => {
      current = false;
      if (created) URL.revokeObjectURL(created);
    };
    // Nur bei einem anderen Bild oder wenn der Upload fertig ist neu laden.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [photo.id, photo.upload_status]);

  if (url === undefined) return <div className={`${className} bg-muted`} />;
  if (url === null) {
    return (
      <p className={`${className} bg-muted p-2 text-sm text-muted-foreground`}>
        Foto noch nicht verfügbar
      </p>
    );
  }
  // Objekt-URL aus der lokalen Datenbank, nichts für die Bildoptimierung.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt={alt} className={className} />;
}
