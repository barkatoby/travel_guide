# Kosten teilen, abrechnen, Plan gegen Ist: Bauplan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans.

**Goal:** Ausgaben ungleich teilen, Schulden abrechnen, Budget je Kategorie mit Soll und Ist.

**Architecture:** Regeln rein in `src/domain`; drei neue Spalten, kein neuer Abgleichsweg; Oberfläche nur im Reiter „Budget“.

**Spec:** docs/superpowers/specs/2026-12-30-kosten-teilen-design.md

## Global Constraints

- Schuldenangaben nur im Reiter „Budget“. Beträge in Euro (ADR 0012), gerechnet in Cent.
- Rechte per RLS, offline nutzbar, keine neuen Abhängigkeiten. Oberfläche deutsch, Bezeichner englisch.

## Review Focus

- Prozente oder Beträge ergeben nicht das Ganze: nicht speichern, Grund nennen.
- Fremdwährung ohne Kurs: nicht abrechnen, als Hinweis nennen.
- Rundung bei Umrechnung: Salden ergeben zusammen null.
- Ausgabe ohne Aufteilung oder ehemaliges Mitglied: sichtbar, kein Absturz.
- Zwei Geräte ändern dieselbe Ausgabe: Anteile passen nicht zum Betrag, wird gemeldet.

### Task 1: Regeln (`src/domain`)

**Files:** `budget.ts`, neu `settlement.ts`, neu `budget-plan.ts`, je mit Test.

**Produces:** `Expense.isRepayment`, `Expense.shares[].percent`; `buildShares(mode, amount, entries)`; `settle(expenses, currency) → {transfers, skipped}`; `readBudgetPlan`, `plannedTotal`, `comparePlan`, `perPersonPerWeek`, `EXPENSIVE_PER_PERSON_WEEK = 1000`.

- [ ] Tests zuerst: 100 bei 70/30 Prozent → 70/30; 10 bei 3×33,33 wird abgelehnt; Beträge 400+200=600 gehen, 400+100 nicht; Rückzahlung zählt in keiner Kostensumme; A zahlt 90 für A,B,C → B und C schulden je 30; nach Rückzahlung von B nur noch C; NOK-Anteile: Salden null.
- [ ] Umsetzen, Tests grün, Commit.

### Task 2: Datenbank

**Files:** `supabase/migrations/20261230120000_expense_splitting.sql`, `supabase/tests/140_expense_splitting.test.sql`, `database.types.ts`.

**Produces:** `expenses.is_repayment`, `expense_shares.percent`, `trips.budget_plan`; `duplicate_trip` kopiert den Plan.

- [ ] Test zuerst: Editor setzt Plan, Viewer nicht; unbekannter Schlüssel und negativer Wert → 23514; private Rückzahlung → 23514; Kopie hat den Plan.
- [ ] Migration, `npm run db:test` grün, Typen neu erzeugen, Commit.

### Task 3: Oberfläche

**Files:** `services/data/expenses.ts`, `features/budget/*` (Aufteilung, Abrechnung, Plan je eigene Datei), `trip-overview.tsx`, `trip-dashboard.tsx`, `dashboard.tsx`.

- [ ] E2E-Test `tests/e2e/splitting.spec.ts`: zwei Konten, Prozentaufteilung, Abrechnung, „Bezahlt“, Plan und Abweichung, keine Schuld in der Übersicht.
- [ ] Umsetzen; Übersichten nutzen `plannedTotal`. Commit.

### Task 4: Abschluss

- [ ] ADR 0017, DATA_MODEL.md, `npm run check`, E2E, Durchsicht, Push, PR.
