import { portalLinks } from "@/domain/portal-links";
import type { Coordinates } from "@/domain/places";

export function PortalLinks({
  place,
  categoryKey,
}: {
  place: { name: string; coordinates: Coordinates | null };
  categoryKey: string | null;
}) {
  return (
    <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
      <span className="text-muted-foreground">Bewertungen ansehen:</span>
      {portalLinks(place, categoryKey).map((link) => (
        <a
          key={link.label}
          href={link.url}
          target="_blank"
          rel="noopener noreferrer"
          className="py-1 underline"
        >
          {link.label}
        </a>
      ))}
    </p>
  );
}
