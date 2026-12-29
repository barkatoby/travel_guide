import { useEffect, useRef, useState } from "react";
import type { DropTarget } from "@/domain/stop-order";

export interface Drag {
  linkId: string;
  over: DropTarget | null;
}

/** Breite des Randstreifens, in dem die Seite beim Ziehen mitscrollt. */
const EDGE = 96;
const SPEED = 12;

/** Tag und Stelle unter dem Zeiger. */
function targetAt(x: number, y: number, dragged: string): DropTarget | null {
  const day = document
    .elementFromPoint(x, y)
    ?.closest<HTMLElement>("[data-drop-day]");
  if (!day) return null;
  const index = [...day.querySelectorAll<HTMLElement>("[data-stop]")]
    .filter((stop) => stop.dataset.stop !== dragged)
    .filter((stop) => {
      const box = stop.getBoundingClientRect();
      return box.top + box.height / 2 < y;
    }).length;
  return { dayId: day.dataset.dropDay!, index };
}

/**
 * Ziehen mit Maus oder Finger. Die eingebaute Zieh-Funktion des Browsers
 * kennt auf dem Handy keine Finger, deshalb Zeigerereignisse.
 */
export function useStopDrag(drop: (linkId: string, to: DropTarget) => void) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const stop = useRef<() => void>(() => {});
  useEffect(() => () => stop.current(), []);

  function start(event: React.PointerEvent, linkId: string) {
    if (event.button !== 0) return;
    event.preventDefault();
    stop.current();
    let { clientX: x, clientY: y } = event;
    let over: DropTarget | null = null;
    let frame = 0;

    const update = () => {
      over = targetAt(x, y, linkId);
      setDrag({ linkId, over });
    };
    const scroll = () => {
      const by = y < EDGE ? -SPEED : y > innerHeight - EDGE ? SPEED : 0;
      if (by) {
        scrollBy(0, by);
        update();
      }
      frame = requestAnimationFrame(scroll);
    };
    const move = (e: PointerEvent) => {
      ({ clientX: x, clientY: y } = e);
      update();
    };
    const end = () => {
      cancelAnimationFrame(frame);
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", end);
      removeEventListener("keydown", key);
      setDrag(null);
    };
    const up = () => {
      end();
      if (over) drop(linkId, over);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") end();
    };

    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", end);
    addEventListener("keydown", key);
    frame = requestAnimationFrame(scroll);
    stop.current = end;
    setDrag({ linkId, over: null });
  }

  return { drag, start };
}
