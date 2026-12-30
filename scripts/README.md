# Skripte

Werkzeuge, die nicht Teil der ausgelieferten App sind. Geplant ist hier der Bau regionaler Kartenpakete ([ADR 0005](../docs/adr/0005-offline-karten.md), Auftrag 4).

`copy-map-worker.mjs` läuft vor `dev` und `build` und legt den Worker von MapLibre nach `public/maplibre/`.

`cleanup-storage.mjs` zählt Fotodateien ohne Eintrag und löscht sie mit `--delete`: `SUPABASE_URL=… SUPABASE_SECRET_KEY=… node scripts/cleanup-storage.mjs`.
