# Skripte

Werkzeuge, die nicht Teil der ausgelieferten App sind. Geplant ist hier der Bau regionaler Kartenpakete ([ADR 0005](../docs/adr/0005-offline-karten.md), Auftrag 4).

`copy-map-worker.mjs` läuft vor `dev` und `build` und legt den Worker von MapLibre nach `public/maplibre/`.

`measure-spots.mjs` misst die Freistehplätze einer Recherche-Datei nach (Gebäude, Wege, in Norwegen Neigung und Wasser) und schreibt `…-gemessen.json`: `GEOAPIFY_API_KEY=… npm run spots:measure -- <datei.json>`.

`cleanup-storage.mjs` zählt Fotodateien ohne Eintrag und löscht sie mit `--delete`: `SUPABASE_URL=… SUPABASE_SECRET_KEY=… node scripts/cleanup-storage.mjs`.
