import { navigationLinks } from "@/domain/geo";
import type { Coordinates } from "@/domain/places";

export function NavigationLinks({ to }: { to: Coordinates }) {
  return (
    <p className="flex flex-wrap items-center gap-x-4 text-sm">
      <span className="text-muted-foreground">Navigation öffnen:</span>
      {navigationLinks(to).map((link) => (
        <a
          key={link.label}
          href={link.href}
          target="_blank"
          rel="noopener noreferrer"
          className="py-2 underline"
        >
          {link.label}
        </a>
      ))}
    </p>
  );
}
