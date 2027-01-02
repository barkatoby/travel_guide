# Lagerfuchs Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans.

**Goal:** Agent für Freistehplätze, Übernahme in die Reiseplanung und Filter „Freistehen“ in „Entdecken“.

**Architecture:** Der Agent schreibt das vorhandene Recherche-Format mit dem neuen Feld `wild_spot`. Beide Importwege speichern es in `places.wild_spot`; „Entdecken“ leitet daraus die Art `wild` ab.

**Spec:** docs/superpowers/specs/2027-01-02-lagerfuchs-design.md

## Global Constraints

- Keine Kosten. Keine privaten Reisedaten im Repository.
- `wild_spot` wird nur gesendet, wenn es `true` ist (die App läuft auch vor der Migration).

## Review Focus

- Kopierte Reise verliert die Kennzeichnung.
- Erneuter Import ohne `wild_spot` löscht die Kennzeichnung.
- Platz ohne Koordinaten erscheint trotzdem unter „Freistehen“.
- Export und erneuter Import behalten die Kennzeichnung.
- Agent liest ohne aktive Sperre.

### Task 1: Datenbank

- [ ] `supabase/migrations/20270102100000_wild_spot.sql`: `places.wild_spot boolean`; `duplicate_trip` kopiert `wild_spot`, `research_rating`, `activity_kind`.
- [ ] `supabase/tests/190_wild_spot.test.sql`: Kopie behält alle drei. `npm run db:test`.

### Task 2: Format, Import, Export

- [ ] Tests in `research-file`, `plan-file`, `plan-import`, `plan-export`, `research-import`, dann `wild_spot?: boolean` in `entrySchema` und allen Schreibwegen.

### Task 3: Entdecken

- [ ] Test in `sights.test.ts`: `kindFor(null, "camping", true) === "wild"`; Filter `category: "wild"`. Dann Chip „Freistehen“ mit Zelt-Symbol.

### Task 4: Agent und Planung

- [ ] `.claude/agents/lagerfuchs.md` mit derselben Sperre; Test prüft Sperre und Beispieldatei.
- [ ] Reiseblog-Agent und Skills `trip-plan-file`, `camping-overlanding` übernehmen seine Plätze.
- [ ] ADR 0022, DATA_MODEL, IMPORTFORMAT, Roadmap. `npm run check`, E2E `sights.spec.ts`.
