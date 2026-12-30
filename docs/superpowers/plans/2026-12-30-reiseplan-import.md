# Reiseplan-Import Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Eine Datei `travel-guide-plan` über das Backend mit Vorschau und Zustimmung in die App importieren.

**Architecture:** Schema und Planung sind reine Funktionen in `src/domain`. `POST /api/trips/import` liest mit `pull_changes` unter dem Token des Benutzers, rechnet Vorschau oder Vorgänge und speichert über die Datenbankfunktion `import_trip_plan` in einer Transaktion.

**Tech Stack:** Next.js Route Handler, zod 4, Supabase (RLS, pgTAP), Vitest, Playwright.

**Spec:** docs/superpowers/specs/2026-12-30-reiseplan-import-design.md

## Global Constraints

- Grenzen: 1 MB, 200 Orte, 100 Tage, je Tag höchstens 20 Stationen.
- Kein Secret Key. Alles mit dem Token des Benutzers, `security invoker`.
- Änderungen an Vorhandenem und alles in Abgeschlossenem sind abgewählt.
- Schichten `app > features > services > domain`. Oberfläche Deutsch, Bezeichner Englisch.
- Keine echten Namen oder Reisedaten in Tests und Beispielen.

## Review Focus

- Vorschau veraltet (jemand ändert dazwischen): Speichern wird abgelehnt, neue Vorschau.
- Ein Ort als Stopp in zwei Tagen: Datei wird mit Begründung abgelehnt.
- Neuer Ort abgewählt, aber in Tagen genannt: Tage ohne ihn, kein Fehler.
- Dieselbe Datei zweimal in dieselbe Reise: keine Doppel, keine Vorauswahl.
- Kaputte oder fremde JSON-Datei: deutsche Meldung, kein 500.

### Task 1: Dateiformat

**Files:** `src/domain/plan-file.ts`, `src/domain/plan-file.test.ts`, `tests/fixtures/plan-example.json`, `scripts/check-plan.mjs`, `package.json` (`plan:check`)
**Produces:** `PLAN_FORMAT = "travel-guide-plan"`, `planFileSchema`, `type PlanFile`, `type PlanPlace`, `type PlanDayEntry`, `parsePlanFile(text: string): PlanFile` (wirft `Error` mit Pfad der ersten Fehler).

- [ ] Tests: Beispiel wird gelesen; kein JSON, falsches Format, > 1 MB, unbekannte `ref`, doppelte `ref`, Stopp in zwei Tagen, 21 Stationen (inkl. Ende des Vortags), Koordinate ohne `source_url` werden abgelehnt.
- [ ] Implementieren; Ortsfelder aus `research-file.ts` wiederverwenden (dort `entrySchema` exportieren), `summary`/`sources`/`researched_at` optional.
- [ ] `npm run plan:check -- tests/fixtures/plan-example.json` meldet Tage und Orte; Commit.

### Task 2: Planung

**Files:** `src/domain/plan-import.ts`, `src/domain/plan-import.test.ts`
**Consumes:** `PlanFile`, `findSame`, `coordinatesToEwkt`.
**Produces:**

```ts
type Row = Record<string, unknown> & { id: string; version: number };
interface Snapshot {
  trips: Row[];
  trip_days: Row[];
  trip_places: Row[];
  places: Row[];
  sources: Row[];
  routes: Row[];
}
interface PlanItem {
  key: string;
  kind: "new" | "change";
  label: string;
  before: string | null;
  after: string;
  completed: boolean;
  stamp: string;
}
interface Op {
  id: string;
  table: string;
  record_id: string;
  action: "insert" | "update";
  fields: Record<string, unknown>;
  base_version: number | null;
}
function buildImport(
  file: PlanFile,
  snapshot: Snapshot,
  options: {
    tripId: string | null;
    startDate: string;
    today: string;
    userId: string;
    categories: { id: string; key: string }[];
    approved: Record<string, string> | null;
    newId: () => string;
  },
): {
  items: PlanItem[];
  problems: string[];
  newTrip: NewTrip | null;
  ops: Op[];
};
const preselected = (item: PlanItem) => item.kind === "new" && !item.completed;
```

Schlüssel: `trip:<feld>`, `trip:period`, `place:<ref>`, `place:<ref>:research|location|country`, `day:<datum>`, `day:<datum>:title|notes|start|end|overnight|rain|route|stops`, `move:<ref>`. `approved` = Schlüssel → `stamp`; abweichender Stempel wirft `StaleError`.
Reihenfolge der Vorgänge: Reise, Orte, Verknüpfungen, Quellen, Tage, Zuordnung der Stopps (`trip_day_id`, `position`). Je Datensatz ein Update.

- [ ] Tests: neue Reise (Vorgänge, Zeitraum, Stopps); gefülltes Feld = Änderung, abgewählt, ohne `approved` kein Vorgang; leeres Feld = neu; vergangener, gefahrener (Route `actual`), besuchter Ort und abgeschlossene Reise = `completed`; Stoppliste als Ganzes, entfallene Orte verlieren nur den Tag; Verschieben; neuer Ort abgewählt; Verlängerung abgelehnt lässt Tage weg; Recherche ersetzt nur Quellen mit `research_summary`; leere Angaben ändern nichts; zweiter Import derselben Datei ohne Einträge; veralteter Stempel.
- [ ] Implementieren, Tests grün, Commit.

### Task 3: Datenbankfunktion

**Files:** `supabase/migrations/20261230100000_import.sql`, `supabase/tests/140_import.test.sql`, `src/services/supabase/database.types.ts`
**Produces:** `public.import_trip_plan(p_new_trip jsonb, p_operations jsonb) returns void`; `p_new_trip` = null oder `{id,name,description,currency,country_codes,start_date,end_date}` für `create_trip`; Blöcke zu 500 über `apply_sync_operations`; Status ≠ `applied` → `raise exception 'import_conflict'` bzw. `'import_rejected'`.

- [ ] pgTAP: alles oder nichts (ein abgelehnter Vorgang, keine Reise), Viewer und Fremde ändern nichts, veraltete Version bricht ab, mehr als 500 Vorgänge, `anon` darf nicht ausführen.
- [ ] `npm run db:test` grün, Commit.

### Task 4: Route

**Files:** `src/services/import/schema.ts`, `src/services/import/server.ts`, `src/app/api/trips/import/route.ts`, `src/app/api/api.test.ts`
**Produces:** `POST /api/trips/import` Body `{file: string, tripId?: uuid, startDate?: date, approved?: Record<string,string>}` → `{data: {kind:"preview", items, problems, startDate, needsDate}}` oder `{data: {kind:"saved", tripId}}`. 401, 400 `invalid_file`, 403 `forbidden` (nur Lesen), 404 `trip_not_found`, 409 `stale`, 429 (60/h).

- [ ] Tests zu 401, 400, 413/Größe, 409; Implementieren; Commit.

### Task 5: Oberfläche und bisheriger Import

**Files:** `src/features/import/plan-import.tsx`, `src/features/trips/trip-list.tsx`, `src/features/trips/trip-plan.tsx`, `src/features/places/research-transfer.tsx`, `tests/e2e/plan-import.spec.ts`
**Produces:** `<PlanImport tripId={string | undefined} />`: Datei, Datum, Teile „Neu“ und „Änderungen“ (Vorher/Nachher, Marke „abgeschlossen“), Speichern. Vorher `syncNow()`; offene oder strittige Änderungen verhindern den Start. Danach `syncNow({full:true})`. In `research-transfer.tsx` sind Einträge `kind === "update"` anfangs abgewählt.

- [ ] E2E: neue Reise importieren; zweite Datei ändert einen Titel erst nach Anhaken. Implementieren, grün, Commit.

### Task 6: Doku und Skill

**Files:** `docs/IMPORTFORMAT.md`, `docs/adr/0017-reiseplan-import.md`, `docs/API_DESIGN.md`, `docs/DEVELOPMENT_ROADMAP.md`, `.claude/skills/trip-plan-file/SKILL.md`

- [ ] Schreiben, `npm run check`, Commit, Push, Pull Request.
