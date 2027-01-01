import { useRef, type TouchEvent } from "react";
import { swipeStep } from "@/domain/swipe";

// Am Bildschirmrand gehört die Geste dem Gerät (zurück auf dem iPhone).
const EDGE = 24;

/** Dort bedeutet Wischen etwas anderes: Eingaben, Karten, breite Tabellen. */
function ownsGesture(element: Element, root: Element) {
  if (element.closest("input, textarea, select, .maplibregl-map")) return true;
  for (let el: Element | null = element; el && el !== root;) {
    if (el.scrollWidth > el.clientWidth + 1) {
      const overflow = getComputedStyle(el).overflowX;
      if (overflow === "auto" || overflow === "scroll") return true;
    }
    el = el.parentElement;
  }
  return false;
}

export function useSwipe(onStep: (step: -1 | 1) => void) {
  const start = useRef<{ x: number; y: number } | null>(null);
  return {
    onTouchStart(e: TouchEvent<HTMLElement>) {
      start.current = null;
      const target = e.target as Element;
      // Dialoge hängen außerhalb, melden ihre Ereignisse aber hierher.
      if (e.touches.length !== 1 || !e.currentTarget.contains(target)) return;
      const { clientX: x, clientY: y } = e.touches[0];
      if (x < EDGE || x > window.innerWidth - EDGE) return;
      if (!ownsGesture(target, e.currentTarget)) start.current = { x, y };
    },
    onTouchEnd(e: TouchEvent<HTMLElement>) {
      const from = start.current;
      start.current = null;
      if (!from) return;
      const { clientX, clientY } = e.changedTouches[0];
      const step = swipeStep(clientX - from.x, clientY - from.y);
      if (step) onStep(step);
    },
    onTouchCancel() {
      start.current = null;
    },
  };
}
