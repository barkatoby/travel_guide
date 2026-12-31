import { Gauge } from "lucide-react";
import Link from "next/link";
import { isOffroad, type DayDistance } from "@/domain/routing";

/** Dezenter Hinweis mit zwei Piktogrammen; die Werte wählt man selbst. */
export function OffroadHint({ day }: { day: DayDistance }) {
  if (!isOffroad(day)) return null;
  return (
    <Link
      href="/fahrzeug"
      className="flex min-h-11 items-center gap-2 self-start text-xs text-muted-foreground hover:text-foreground md:min-h-9"
    >
      <span
        aria-hidden
        className="rounded border border-current px-1 text-[0.65rem] leading-4 font-bold"
      >
        4×4
      </span>
      <Gauge aria-hidden className="size-4" />
      Offroad-Abschnitt: Reifendruck anpassen
    </Link>
  );
}
