# 0002: Ein Projekt mit Schichten und Fachmodulen

**Status:** angenommen, Dezember 2026

## Kontext

Die App umfasst zwölf Fachmodule, wird aber als eine Anwendung ausgeliefert. Kartenanbieter, Routing und Datenquelle sollen austauschbar sein.

## Entscheidung

Ein einziges Next.js-Projekt, kein Monorepo. Der Code ist in `app`, `features`, `services` und `domain` geteilt, und Importe laufen nur in diese Richtung. ESLint prüft das. Features sprechen untereinander nur über ihre `index.ts`.

Lastenheft und Aufträge liegen unter `docs/`, damit das Hauptverzeichnis übersichtlich bleibt.

## Verworfen

- **Monorepo:** Es gibt nur eine auslieferbare Anwendung, der Mehraufwand brächte nichts.
- **Ordner nach Dateityp** (`hooks/`, `forms/`, ...): Eine Änderung an einem Modul würde sich über das ganze Projekt verteilen.

## Folgen

Die Regel zur `index.ts` prüft ESLint noch nicht. Sie kommt hinzu, sobald zwei Features voneinander abhängen.
