# Orte finden und Einschätzungen importieren: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** In einer Reise Orte in der Nähe finden und vormerken, Portale verlinken und recherchierte Einschätzungen aus einer Datei importieren.

**Architecture:** Ein Route Handler fragt Geoapify Places; alles Weitere läuft offline-first über die lokale Datenbank und den vorhandenen Abgleich (`save(changes)`). Die Regeln (Treffer umformen, Doppel erkennen, Import planen) sind reine Funktionen in `domain` und `services`.

**Tech Stack:** Next.js, TypeScript, Zod, Dexie, Supabase (RLS, pgTAP), MapLibre, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-29-orte-finden-design.md`

## Global Constraints

- Keine Kosten: nur Geoapify (kostenloser Tarif), keine KI-Aufrufe aus der App.
- `GEOAPIFY_API_KEY` nur auf dem Server.
- Keine Sterne oder Noten aus Google, Booking, GetYourGuide, park4night; kein automatischer Link auf park4night.
- Schichten `app > features > services > domain`; Oberfläche Deutsch, Bezeichner Englisch.
- Kein Code setzt ein Land oder eine Region voraus. Keine echten Reisedaten in Tests.
- Offline liest die Oberfläche nur die lokale Datenbank.
- Vor Next.js-Code die Anleitung in `node_modules/next/dist/docs/` lesen.
- Vor jedem Push `npm run check`.

## Review Focus

- Zweimal schnell „Vormerken“: es entsteht ein Ort, nicht zwei (Aufgabe 4).
- Treffer ohne Adresse, Land oder mit Website ohne `http`: wird gespeichert, das Feld bleibt leer (Aufgabe 2).
- Datei ist kein JSON, zu groß oder ein anderes Format: deutliche Meldung, nichts ändert sich (Aufgabe 5).
- Derselbe Ort zweimal in einer Datei: ein Ort (Aufgabe 5).
- `id` eines gelöschten Ortes oder eines Ortes einer anderen Reise: übersprungen und genannt (Aufgabe 5).

---

### Task 1: Spalten für die Einschätzung

**Files:**

- Create: `supabase/migrations/20261229220000_research.sql`, `supabase/tests/100_research.test.sql`
- Modify: `src/services/data/place-copy.ts` (Liste `PLACE`), `src/services/supabase/database.types.ts`, `docs/DATA_MODEL.md`
- Test: `src/services/data/place-copy.test.ts`

**Interfaces:**

- Produces: `places.research_summary text` (Check: `char_length(research_summary) <= 1500`), `places.researched_at date`, beide nullable; in `Row<"places">` und `Place` vorhanden.

- [ ] **Step 1:** pgTAP-Test im Stil von `090_routing.test.sql`: Editor setzt `research_summary` und `researched_at` (1 Zeile betroffen), Viewer 0 Zeilen, 1501 Zeichen werfen `23514`, `duplicate_trip` kopiert beide Werte, `pull_changes` liefert `research_summary`.
- [ ] **Step 2:** In `place-copy.test.ts` dem Quellort `research_summary: "Text"` und `researched_at: "2031-01-01"` geben; die Kopie erwartet beide in `fields`.
- [ ] **Step 3:** `npm run db:test` und `npm test -- place-copy` schlagen fehl (Docker: `sudo dockerd` starten).
- [ ] **Step 4:** Migration: Spalten anlegen und `public.duplicate_trip` neu erstellen (Stand aus `20261229190000_place_isolation.sql`, spätere Fassungen vorher mit `grep -rn "duplicate_trip" supabase/migrations` suchen), mit beiden Spalten im `insert into public.places`. `PLACE` ergänzen. Typen mit `npm run db:types`.
- [ ] **Step 5:** Beide Tests bestehen. Commit „Spalten für recherchierte Einschätzungen“.

### Task 2: Regeln für Treffer, Doppel und Portal-Links

**Files:**

- Create: `src/domain/discovery.ts`, `src/domain/portal-links.ts`
- Test: `src/domain/discovery.test.ts`, `src/domain/portal-links.test.ts`

**Interfaces:**

- Produces:
  - `type SearchKind = "camping" | "hut" | "waterfall" | "viewpoint" | "beach" | "sight"`
  - `SEARCH_KINDS: Record<SearchKind, { label: string; categories: string; categoryKey: string }>` (Werte aus der Tabelle „Orte finden“ der Spec)
  - `RADII_KM = [5, 10, 25, 50] as const`
  - `interface NearbyHit { name: string; coordinates: Coordinates; address: string; countryCode: string | null; website: string; openingHours: string | null; sourceUrl: string | null; distanceM: number }`
  - `interface Known { name: string; coordinates: Coordinates | null; sourceUrls?: string[] }`
  - `findSame<T extends Known>(candidate: Known, existing: T[]): T | null`
  - `portalLinks(place: { name: string; coordinates: Coordinates | null }, categoryKey: string | null): { label: string; url: string }[]`

- [ ] **Step 1: Tests schreiben**

```ts
const at = (lat: number, lng: number) => ({ lat, lng });
// findSame
expect(
  findSame({ name: "See", coordinates: at(50, 10) }, [
    { name: "see", coordinates: at(50.0005, 10) },
  ]),
).not.toBeNull(); // ~55 m
expect(
  findSame({ name: "See", coordinates: at(50, 10) }, [
    { name: "See", coordinates: at(50.002, 10) },
  ]),
).toBeNull(); // ~220 m
expect(
  findSame({ name: "See", coordinates: null }, [
    { name: "SEE", coordinates: at(50, 10) },
  ]),
).not.toBeNull();
expect(
  findSame({ name: "A", coordinates: at(0, 0), sourceUrls: ["u"] }, [
    { name: "B", coordinates: at(1, 1), sourceUrls: ["u"] },
  ]),
).not.toBeNull();
// portalLinks
const labels = (key: string | null) =>
  portalLinks({ name: "Ort A & B", coordinates: at(50, 10) }, key).map(
    (l) => l.label,
  );
expect(labels("camping")).toEqual(["Google Maps", "Booking"]);
expect(labels("nature")).toEqual(["Google Maps", "GetYourGuide"]);
expect(labels("food")).toEqual(["Google Maps"]);
expect(
  portalLinks({ name: "Ort A & B", coordinates: null }, "camping")[0].url,
).toContain("Ort%20A%20%26%20B");
```

- [ ] **Step 2:** `npm test -- discovery portal-links` schlägt fehl.
- [ ] **Step 3:** Adressformate vor dem Schreiben per Websuche oder Aufruf prüfen. Ausgangspunkt: `https://www.google.com/maps/search/?api=1&query=`, `https://www.booking.com/searchresults.html?ss=`, `https://www.getyourguide.com/s/?q=`. Google bekommt Name und Koordinaten, die anderen den Namen. `findSame` nutzt `distanceMeters` aus `domain/geo`; Reihenfolge: gleiche Quelle, sonst gleicher Name und (≤ 100 m oder eine Lage fehlt).
- [ ] **Step 4:** Tests bestehen. Commit „Regeln für Ortstreffer und Portal-Links“.

### Task 3: Suche auf dem Server

**Files:**

- Create: `src/services/discovery/geoapify-places.ts`, `src/app/api/places/search/route.ts`
- Modify: `src/services/routing/client.ts`, `docs/API_DESIGN.md`
- Test: `src/services/discovery/geoapify-places.test.ts`, `src/app/api/api.test.ts`

**Interfaces:**

- Consumes: `SEARCH_KINDS`, `NearbyHit`; `respond`, `failure`, `unavailable`, `rateLimited`.
- Produces:
  - `searchNearby(query: { kind: SearchKind; center: Coordinates; radiusKm: number }, key: string | undefined, fetcher?: typeof fetch): Promise<{ hits: NearbyHit[]; truncated: boolean }>`
  - `GET /api/places/search?kind=&lat=&lng=&radius=` → `{ data: { hits, truncated } }`, Limit `{ name: "places", perHour: 100 }`
  - `requestNearby(query, signal?): Promise<{ hits: NearbyHit[]; truncated: boolean }>`

- [ ] **Step 1:** Tests mit nachgebautem `fetcher` (Aufbau wie in `routing.test.ts`):
  - URL enthält `categories=camping.camp_site%2Ccamping.caravan_site`, `filter=circle%3A10%2C50%2C5000`, `limit=61`.
  - Treffer ohne `name` entfällt; `website: "example.org"` wird `""`; fehlende Adresse `""`, fehlendes Land `null`.
  - `datasource.raw` mit `osm_type: "w", osm_id: 5` ergibt `https://www.openstreetmap.org/way/5` (`n` node, `r` relation; sonst `null`).
  - Bei `waterfall` bleiben nur Treffer mit `raw.waterway === "waterfall"`.
  - 61 Rohtreffer: 60 Ergebnisse, `truncated: true`. Sortiert nach `distanceM`.
  - Ohne Schlüssel und bei Netzfehler `ServiceError` 503, bei 429 entsprechend.
  - Route: ohne Sitzung 401; `radius=7`, `kind=x`, `lat=91` ergeben 400.
- [ ] **Step 2:** `npm test -- geoapify-places api` schlägt fehl.
- [ ] **Step 3:** Umsetzen. Endpunkt `https://api.geoapify.com/v2/places` mit `bias=proximity:lng,lat`, `lang=de`, Zeitlimit 10 s; Fehler ohne URL, weil sie den Schlüssel enthält. `raw.osm_type` an einem echten Aufruf prüfen.
- [ ] **Step 4:** Tests bestehen. Commit „Orte in der Nähe über Geoapify suchen“.

### Task 4: Suchen und Vormerken in der Reise

**Files:**

- Create: `src/features/places/nearby-search.tsx`, `src/features/places/portal-links.tsx`, `src/services/data/discovery.ts`
- Modify: `src/features/places/place-browser.tsx`, `src/features/places/place-detail.tsx`
- Test: `src/services/data/discovery.test.ts`, `tests/e2e/discovery.spec.ts`

**Interfaces:**

- Consumes: `requestNearby`, `findSame`, `portalLinks`, `MapCanvas`, `AddressHit` über `requestAddresses`.
- Produces:
  - `newPlaceChanges(input: NewPlace, userId: string, tripId: string): Change[]` mit `interface NewPlace { name: string; categoryId: string | null; coordinates: Coordinates | null; address: string; countryCode: string | null; website: string; openingHours: string | null; sources: NewSource[]; research?: { summary: string; researchedAt: string; confidence: number | null } }` und `interface NewSource { url: string; publisher: string; retrievedAt: string; official: boolean; fields: string[] }`
  - `saveHit(userId: string, tripId: string, hit: NearbyHit, categoryId: string | null): Promise<void>`
  - `<PortalLinks place categoryKey />`

- [ ] **Step 1:** Unit-Test: `newPlaceChanges` liefert in dieser Reihenfolge `places`, `trip_places` (`planning_status: "saved"`), `sources`; Ort mit `verification_status: "unverified"` ohne `research`, mit `research` `"researched"`; `location` als EWKT.
- [ ] **Step 2:** Test schlägt fehl; umsetzen (`saveHit` setzt Quelle mit Herausgeber „OpenStreetMap“, heutigem Datum, `fields: ["location"]`); Test besteht.
- [ ] **Step 3:** E2E im Stil von `map.spec.ts`, Suche per `page.route("**/api/places/search**")` mit zwei erfundenen Treffern: Reiter „Orte“, „Orte in der Nähe finden“, Mittelpunkt, Art, Umkreis, suchen; Doppelklick auf „Vormerken“ ergibt genau eine Zeile in der Ortsliste; der Treffer zeigt danach „Schon vorgemerkt“; die Ortsdetails zeigen die Portal-Links. Ohne Netz ist der Knopf deaktiviert mit „Die Suche braucht eine Verbindung.“
- [ ] **Step 4:** Umsetzen. Mittelpunkt: Auswahl aus den Orten der Reise mit Koordinaten oder Adresssuche (eigenes Suchfeld, nicht `AddressSearch`, das ein Formular füllt). Während des Speicherns ist „Vormerken“ gesperrt. Texte aus der Spec: „Luftlinie“, Camping-Hinweis, Namensnennung wie bei `AddressSearch`.
- [ ] **Step 5:** `npm test` und `npm run test:e2e -- discovery --trace off` bestehen; Bildschirmfoto in Handybreite ansehen. Commit „Orte in der Nähe finden und vormerken“.

### Task 5: Dateiformat und Importplan

**Files:**

- Create: `src/domain/research-file.ts`, `src/services/data/research-import.ts`
- Test: `src/domain/research-file.test.ts`, `src/services/data/research-import.test.ts`

**Interfaces:**

- Consumes: `newPlaceChanges`, `findSame`, `listPlaces`, `save`.
- Produces:
  - `parseResearchFile(text: string): { entries: ResearchEntry[]; invalid: { name: string; reason: string }[] }`; wirft `Error` mit deutscher Meldung bei kaputter Datei, falschem `format`/`version`, über 1 MB oder 200 Orten
  - `planImport(entries: ResearchEntry[], places: Place[], sources: StoredSource[], tripId: string, userId: string, categories: Category[]): { items: ImportItem[]; skipped: { name: string; reason: string }[] }` mit `interface ImportItem { key: string; name: string; kind: "new" | "update"; summary: string; changes: Change[] }`
  - `applyImport(items: ImportItem[]): Promise<void>`
  - `exportRequest(places: Place[]): string`

- [ ] **Step 1:** Tests. `parseResearchFile`: Beispiel aus der Spec wird gelesen; Zusatzfelder ignoriert; `"kein json"`, falsches Format und 201 Orte werfen; Eintrag ohne Quelle, mit `summary` von 1501 Zeichen, `url: "javascript:x"` oder `lat: 91` landet in `invalid`, die übrigen bleiben.
- [ ] **Step 2:** Tests `planImport`:
  - `id: null`, unbekannter Name: `kind: "new"`, `confidence: "medium"` wird 50, Quellen mit `supported_fields: ["research_summary"]`, `source_url` der Lage als eigene Quelle mit `["location"]`.
  - `id` eines Ortes der Reise: `update` nur von `research_summary`, `researched_at`, `confidence`, `verification_status`; alte Quellen mit `research_summary` bekommen `deleted_at`, andere bleiben; `verified` bleibt `verified`.
  - `id` fremd oder gelöscht: in `skipped`.
  - Zweimal derselbe neue Ort in einer Datei: ein `ImportItem`, der spätere gewinnt.
  - `id: null`, gleicher Name in 50 m: `update`.
- [ ] **Step 3:** `exportRequest`-Test: enthält je Ort nur `id`, `name`, `category`, `location`, `country_code`; keine Notiz, kein `description`.
- [ ] **Step 4:** Tests schlagen fehl; umsetzen (Zod wie in `domain/forms.ts`); Tests bestehen. Commit „Recherche-Dateien lesen und Import planen“.

### Task 6: Import, Export und Anzeige

**Files:**

- Create: `src/features/places/research-transfer.tsx`, `src/features/places/assessment.tsx`
- Modify: `src/features/places/place-browser.tsx`, `src/features/places/place-detail.tsx`, `src/services/data/places.ts`
- Test: `tests/e2e/discovery.spec.ts`

**Interfaces:**

- Consumes: Aufgabe 5.
- Produces: `removeAssessment(placeId: string): Promise<void>` (setzt `research_summary`, `researched_at`, `confidence` auf `null`, `verification_status` von `researched` auf `unverified`, löscht Quellen mit `research_summary`).

- [ ] **Step 1:** E2E: Datei mit zwei erfundenen Orten importieren, Vorschau zeigt „Neu“, einen abwählen, bestätigen; nur einer erscheint. Ortsdetails zeigen „Einschätzung aus dem Netz“, Datum, „Verlässlichkeit: mittel“, Quelle; nach `context.setOffline(true)` noch lesbar; „Einschätzung entfernen“ entfernt Text und Quelle. Eine kaputte Datei zeigt eine Meldung und ändert nichts.
- [ ] **Step 2:** Test schlägt fehl.
- [ ] **Step 3:** Umsetzen. „Für Recherche exportieren“ und „Recherche importieren“ im Reiter „Orte“, Import nur mit Bearbeitungsrecht. Export lädt `recherche-anfrage.json` mit allen vorgemerkten Orten der Reise. Recherche-Quellen erscheinen nur unter der Einschätzung, nicht im Abschnitt „Quellen“. Verlässlichkeit: ab 70 „hoch“, ab 40 „mittel“, darunter „niedrig“.
- [ ] **Step 4:** E2E besteht. Commit „Einschätzungen importieren und anzeigen“.

### Task 7: Dokumente und Abschluss

**Files:**

- Create: `docs/adr/0012-recherche-im-projekt.md`
- Modify: `docs/adr/README.md`, `docs/DEVELOPMENT_ROADMAP.md`, `docs/DATA_MODEL.md`

- [ ] **Step 1:** ADR: Abweichung vom Lastenheft 4.1 (Recherche nicht in der App), Grund „keine Kosten“, keine Portalbewertungen und warum.
- [ ] **Step 2:** Roadmap und Datenmodell ergänzen.
- [ ] **Step 3:** `npm run check`, `npm run db:test` und die E2E-Tests bestehen. Commit „Orte finden dokumentieren“, Push, PR.
