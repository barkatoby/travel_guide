"use client";

import {
  CalendarDays,
  House,
  Luggage,
  Map as MapIcon,
  MapPin,
  Settings,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

/**
 * Ein Menüpunkt erscheint, sobald sein Bereich funktioniert
 * (docs/DEVELOPMENT_ROADMAP.md).
 */
const ITEMS: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/", label: "Übersicht", icon: House },
  { href: "/reisen", label: "Reisen", icon: Luggage },
  { href: "/karte", label: "Karte", icon: MapIcon },
  { href: "/planung", label: "Tagesplan", icon: CalendarDays },
  { href: "/orte", label: "Orte", icon: MapPin },
  { href: "/einstellungen", label: "Einstellungen", icon: Settings },
];

function activeHref(pathname: string) {
  if (pathname.endsWith("/planung")) return "/planung";
  return ITEMS.findLast((item) => pathname.startsWith(item.href))?.href;
}

function NavList({ current }: { current?: string }) {
  return (
    <ul className="grid grid-cols-6 md:flex md:flex-col md:gap-1">
      {ITEMS.map(({ href, label, icon: Icon }) => (
        <li key={href}>
          <Link
            href={href}
            aria-current={current === href ? "page" : undefined}
            className={cn(
              "flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg text-[0.65rem] text-muted-foreground md:min-h-10 md:flex-row md:justify-start md:gap-3 md:px-3 md:text-sm",
              "hover:bg-accent hover:text-foreground aria-[current=page]:bg-accent aria-[current=page]:font-semibold aria-[current=page]:text-primary",
            )}
          >
            <Icon className="size-5" aria-hidden />
            {label}
          </Link>
        </li>
      ))}
    </ul>
  );
}

function CurrentNav() {
  return <NavList current={activeHref(usePathname())} />;
}

function subscribe(listener: () => void) {
  window.addEventListener("online", listener);
  window.addEventListener("offline", listener);
  return () => {
    window.removeEventListener("online", listener);
    window.removeEventListener("offline", listener);
  };
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const online = useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );
  return (
    <div className="flex flex-1 flex-col md:flex-row">
      <a
        href="#inhalt"
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-card focus:p-3"
      >
        Zum Inhalt springen
      </a>
      <nav
        aria-label="Hauptnavigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t bg-card px-1 pb-[env(safe-area-inset-bottom)] md:sticky md:top-0 md:h-dvh md:w-56 md:shrink-0 md:border-t-0 md:border-r md:px-3 md:py-5"
      >
        <p className="mb-4 hidden px-3 font-display text-lg leading-tight md:block">
          Travel Dashboard
        </p>
        <Suspense fallback={<NavList />}>
          <CurrentNav />
        </Suspense>
      </nav>
      <main
        id="inhalt"
        className="mx-auto flex w-full max-w-5xl min-w-0 flex-1 flex-col gap-6 px-4 pt-5 pb-28 md:px-8 md:pt-8 md:pb-12"
      >
        {!online && (
          <p
            role="status"
            className="rounded-lg border-l-4 border-signal bg-card p-3 text-sm"
          >
            Keine Verbindung. Ansehen und Speichern geht erst wieder online.
          </p>
        )}
        {children}
      </main>
    </div>
  );
}
