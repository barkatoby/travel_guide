# 0003: Rechte werden in der Datenbank durchgesetzt

**Status:** angenommen, Dezember 2026

## Kontext

Der Browser spricht direkt mit Supabase, auch bei der Synchronisation. Eine Prüfung nur in Oberfläche oder API ließe sich umgehen.

## Entscheidung

Row Level Security ist auf jeder Tabelle aktiv. Policies stützen sich auf Hilfsfunktionen, die die Rolle des angemeldeten Benutzers in einer Reise liefern. Diese Funktionen liegen in einem Schema, das die API nicht anbietet, und verhindern, dass sich Policies auf `trip_members` selbst aufrufen.

Private Daten liegen in eigenen Tabellen oder tragen eine Sichtbarkeit, die in der Policy geprüft wird. Der Secret Key umgeht RLS und wird nur auf dem Server in begründeten Einzelfällen verwendet.

`src/domain/trip-permissions.ts` bildet dieselben Regeln für die Oberfläche ab, damit sie passende Schaltflächen zeigt.

## Folgen

Die Regeln stehen an zwei Stellen. Datenbanktests prüfen deshalb dieselbe Matrix wie die Unit-Tests, jeweils auch mit einem fremden Benutzer.
