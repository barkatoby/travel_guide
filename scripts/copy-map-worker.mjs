// MapLibre startet einen Web Worker aus einer eigenen Datei, die wiederum eine
// zweite importiert. Beide werden unverändert ausgeliefert, damit die App ohne
// fremdes CDN auskommt.
import { copyFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
mkdirSync(`${root}public/maplibre`, { recursive: true });
for (const file of ["maplibre-gl-worker.mjs", "maplibre-gl-shared.mjs"]) {
  copyFileSync(
    `${root}node_modules/maplibre-gl/dist/${file}`,
    `${root}public/maplibre/${file}`,
  );
}
