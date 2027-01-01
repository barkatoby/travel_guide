"use client";

import { ChevronLeft } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { backTarget, visit } from "@/domain/navigation";

const KEY = "navigation-stack";

// Ohne Sitzungsspeicher führt der Knopf eine Ebene höher.
function read(): string[] {
  try {
    const value = JSON.parse(sessionStorage.getItem(KEY) ?? "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function write(stack: string[]) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(stack));
  } catch {}
}

const currentPath = () => location.pathname + location.search;

/**
 * Für Ansichten, die nur die Abfrage der Adresse ändern: Der Knopf bemerkt
 * sonst nur neue Pfade. `replace` ersetzt den obersten Eintrag.
 */
export function recordVisit(path: string, replace = false) {
  const stack = read();
  write(visit(replace ? stack.slice(0, -1) : stack, path));
}

export function BackButton() {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    write(visit(read(), currentPath()));
  }, [pathname]);

  if (pathname === "/") return null;
  return (
    <Button
      variant="ghost"
      className="-mb-3 -ml-2 min-h-11 self-start px-2"
      onClick={() => {
        const stack = read();
        const path = currentPath();
        const target = backTarget(stack, path);
        // Erst die aktuelle Seite streichen, sonst führt „Zurück“ im Kreis.
        write(stack.at(-1) === path ? stack.slice(0, -1) : stack);
        router.replace(target);
      }}
    >
      <ChevronLeft aria-hidden />
      Zurück
    </Button>
  );
}
