"use client";

import { ChevronDown } from "lucide-react";
import { useId, useState } from "react";
import { cn } from "@/lib/utils";

/** Merkt sich je Gerät, ob der Bereich zugeklappt ist. */
function useCollapsed(name: string) {
  const key = `collapsed:${name}`;
  // Ohne Gerätespeicher gilt die Wahl nur, solange die Seite offen ist.
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(key) !== null;
    } catch {
      return false;
    }
  });
  const toggle = () => {
    setCollapsed(!collapsed);
    try {
      if (collapsed) localStorage.removeItem(key);
      else localStorage.setItem(key, "1");
    } catch {}
  };
  return [collapsed, toggle] as const;
}

/**
 * Karte, deren Inhalt sich über die Überschrift zuklappen lässt. Zugeklappt
 * bleibt `summary` sichtbar. Nur für Inhalte, die erst im Browser entstehen.
 */
export function CollapsibleCard({
  name,
  title,
  summary,
  action,
  children,
}: {
  /** Schlüssel, unter dem sich das Gerät den Zustand merkt. */
  name: string;
  title: string;
  summary?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  const [collapsed, toggle] = useCollapsed(name);
  const body = useId();
  return (
    <section
      aria-label={title}
      className="flex min-w-0 flex-col gap-3 rounded-xl border bg-card p-4"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="min-w-0 flex-1 text-xl">
          <button
            type="button"
            aria-expanded={!collapsed}
            aria-controls={body}
            onClick={toggle}
            className="flex min-h-11 w-full items-center gap-2 text-left"
          >
            <ChevronDown
              aria-hidden
              className={cn(
                "size-5 shrink-0 text-muted-foreground",
                collapsed && "-rotate-90",
              )}
            />
            {title}
          </button>
        </h2>
        {!collapsed && action}
      </div>
      {collapsed && summary && (
        <p className="text-sm break-words text-muted-foreground">{summary}</p>
      )}
      <div
        id={body}
        hidden={collapsed}
        className={cn(!collapsed && "contents")}
      >
        {children}
      </div>
    </section>
  );
}
