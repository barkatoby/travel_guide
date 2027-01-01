import { ChevronRight, type LucideIcon } from "lucide-react";
import Link from "next/link";

export interface LinkRow {
  href: string;
  label: string;
  icon: LucideIcon;
  note?: string;
}

/** Große, antippbare Zeilen, etwa im Menü „Mehr“. */
export function LinkList({ label, rows }: { label: string; rows: LinkRow[] }) {
  return (
    <ul aria-label={label} className="divide-y rounded-xl border bg-card px-3">
      {rows.map(({ href, label, icon: Icon, note }) => (
        <li key={href}>
          <Link href={href} className="flex min-h-12 items-center gap-3">
            <Icon className="size-5 shrink-0 text-primary" aria-hidden />
            <span>{label}</span>
            <span className="ml-auto text-right text-sm text-muted-foreground">
              {note}
            </span>
            <ChevronRight
              className="size-4 shrink-0 text-muted-foreground"
              aria-hidden
            />
          </Link>
        </li>
      ))}
    </ul>
  );
}
