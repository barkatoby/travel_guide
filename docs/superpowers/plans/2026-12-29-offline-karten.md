# Offline-Karten: Umsetzungsplan

> **Für Agenten:** Ausführung mit superpowers:executing-plans, Aufgabe für Aufgabe.

**Ziel:** Karten entlang der Route oder um den Standort auf dem Gerät speichern und ohne Netz anzeigen.

**Aufbau:** Die Kachelmenge ist reine Geometrie in `domain`. `services/maps/offline` holt die Kacheln per Bereichsabfrage aus einer PMTiles-Datei, legt sie in einer eigenen Dexie-Datenbank ab und liefert sie MapLibre über ein eigenes Protokoll. `features/offline-maps` fragt nach und verwaltet.

**Technik:** pmtiles, @protomaps/basemaps, maplibre-gl 6, Dexie, Vitest, Playwright.

**Entwurf:** [2026-12-29-offline-karten-design.md](../specs/2026-12-29-offline-karten-design.md)

## Feste Werte

- Route: grob 100 km, Zoom 0–11; fein 10 km, Zoom 12–14.
- Ohne Route: grob 600 km, Zoom 0–10; fein 10 km, Zoom 11–14.
- Region: gewählter Ausschnitt, Zoom 0–11.
- Sprung ab 300 km Luftlinie ohne gespeicherte Route: standardmäßig mitgeladen, abwählbar.
- Rückfrage ab 14 Tagen vor Beginn, nicht unter 1 MB, „Später“ bis zum nächsten Tag oder bis sich die Route ändert.
- Neue Umgebungsfrage ab 100 km Abstand.
- Quelle über `NEXT_PUBLIC_MAP_ARCHIVE_URL` austauschbar.
- Kein Land und keine Region im Code. Oberfläche deutsch, Bezeichner englisch.

## Worauf besonders zu achten ist

1. Abbruch mitten im Laden: gespeicherte Kacheln bleiben, der nächste Lauf holt nur den Rest.
2. Route über den 180. Längengrad oder in hohen Breiten: Kachelnummern bleiben gültig.
3. Speicher voll: verständliche Meldung, Karte bleibt „unvollständig“.
4. Löschen einer Karte, die Kacheln mit anderen teilt: gemeinsame bleiben.
5. Quelle nicht erreichbar oder antwortet ohne Bereichsabfrage: Fehler statt 135-GB-Download.

## Aufgabe 1: Zwei Detailstufen erproben

- [ ] Stil mit drei Quellen (`base` Zoom 0–10, `mid` 11, `detail` 12–14) aus `@protomaps/basemaps` in `src/services/maps/offline/style.ts`: `offlineStyle(origin: string): StyleSpecification`
- [ ] Mit echten Kacheln in Chromium ansehen: innerhalb und außerhalb des feinen Bereichs, keine leere Fläche, keine doppelten Namen.
- [ ] Schriften (lateinisch, griechisch, kyrillisch) und Sprites nach `public/basemap/`.

## Aufgabe 2: Kachelmenge

`src/domain/offline-maps.ts` mit Test.

- `tileId(z,x,y)`, `tilesAround(path: Coordinates[], radiusKm, minZoom, maxZoom, into?: Set<number>): Set<number>`
- `tripRoute(days, stops, places, routes): Leg[]` mit `Leg = { key, from, to, path, meters, jump }`
- `routeTiles(legs, skipped: Set<string>): Set<number>`, `areaTiles(center)`, `regionTiles(bounds)`
- Tests: Punkt am Äquator deckt seine Kachel und die im Umkreis ab, nichts außerhalb; Datumsgrenze; Breite 84°; abgewählter Sprung deckt nur die Enden.

## Aufgabe 3: Laden, Speichern, Löschen

`src/services/maps/offline/{archive,store,download}.ts` mit Tests (fake-indexeddb, selbst erzeugte PMTiles-Datei).

- `openArchive(url)` mit `locate(ids): Promise<TileRef[]>` und `read(refs, onTile, signal)`; benachbarte Bereiche zusammengefasst.
- `OfflineStore`: `maps()`, `missing(ids)`, `putTiles`, `saveMap`, `deleteMap` (behält geteilte), `clearNames`.
- `planDownload(store, archive, ids)` liefert fehlende Verweise und Bytes; `download(...)` speichert laufend, ist abbrechbar und fortsetzbar.
- Tests: zweiter Lauf lädt nichts; Abbruch und Fortsetzen; gemeinsame Kacheln überleben das Löschen; Antwort ohne 206 ist ein Fehler.

## Aufgabe 4: Anzeige ohne Netz

- `protocol.ts`: `offline://{quelle}/{z}/{x}/{y}`, entpackt gzip, fehlende Kachel ist leer.
- `provider.loadStyle()` nimmt den Offline-Stil, wenn der Online-Stil nicht lädt und Karten vorhanden sind.
- CSP: Quelle in `connect-src` (Test in `security-headers.test.ts`).

## Aufgabe 5: Rückfrage und Einstellungen

- `src/features/offline-maps/`: Daten sammeln, Hinweis (`AuthGate`-Banner), Abschnitt in den Einstellungen mit Liste, Laden, Aktualisieren, Löschen, Fortschritt, Region.
- Beim Abmelden bleiben Kacheln, Namen werden entfernt.

## Aufgabe 6: Prüfen und dokumentieren

- Browsertest `tests/e2e/offline-maps.spec.ts`: laden, Flugmodus, Neustart, ansehen, löschen.
- ADR 0010 ersetzt 0005; `KARTEN.md`, `OFFLINE.md`, Roadmap.
- `npm run check`, Sicherheitsblick, Pull Request.
