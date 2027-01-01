# Gestaltung und Dashboard Implementation Plan

> **For agentic workers:** superpowers:executing-plans. Ausführung direkt in der
> Sitzung; der Benutzer hat die Bilder freigegeben, ein eigener Plan-Review
> entfällt.

**Goal:** Dunkles Design, Reise-Dashboard, ruhigere Seiten.
**Architecture:** Reine Rechnungen nach `src/domain`, Laden der Reisedaten nach
`features/trips/trip-data.ts`, Ansichten in `features`.
**Tech Stack:** Next.js 16, Tailwind 4, Vitest, Playwright.
**Spec:** `docs/superpowers/specs/2027-01-01-design-dashboard-design.md`

## Global Constraints

- Oberfläche deutsch, Bezeichner englisch; kein Land, keine Reise voraussetzen.
- Schichten `app > features > services > domain`.
- `npm run check` vor jedem Push.

## Review Focus

- Reise ohne Termine oder ohne Tage: Dashboard zeigt „–“, keinen Fehler.
- Reise beendet: keine negativen Tage.
- Zweimal dasselbe Land (Reise und Ort, andere Schreibweise): nur einmal.
- Leere Packliste ist nicht „erledigt“.
- Direktaufruf `?tag=99`: Liste statt Fehler.

### Task 1: Rechnungen (`src/domain/dashboard.ts`, Test zuerst)

`daysLeft(progress): number`, `drivenMeters(legs, driven, today): number`,
`tripCountries(tripCodes, dayCountries, today): {code, visited}[]`,
`packingDone(items): boolean`; `menuEntry("/heute") === "/heute"`.

### Task 2: Design

Farben, Schrift, `theme-color`, Manifest.

### Task 3: Dashboard

`trip-data.ts`, `trip-dashboard.tsx` neu, `components/palm-header.tsx`,
Route `/`, sechster Knopf.

### Task 4: Heute (`/heute`) und Tagesplan (Liste, `?tag=N`, Bearbeiten)

### Task 5: Orte und Karte

### Task 6: E2E anpassen, Bilder prüfen, Dokumentation, Pull Request
