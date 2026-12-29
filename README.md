# Personal Travel Dashboard

Private, offlinefähige Web-App zum Planen, Organisieren und Dokumentieren von Reisen, mit KI-gestützter Recherche. Mehrere Personen können gemeinsam an einer Reise arbeiten.

**Stand:** Datenbank mit Rechten, Anmeldung, Reisen mit Rollen und Einladungen, Orte und Tagesplanung sind umgesetzt. Die Karte zeigt Orte und Tagesetappen. Die App ist installierbar, startet ohne Verbindung und gleicht Änderungen später ab; Offline-Kartenpakete fehlen noch. Reisen lassen sich duplizieren und haben Titelbild und Regionen. Jede Reise hat Budget, Journal mit Fotos, Aktivitäten mit GPX-Import und Buchungen. KI-Assistent und die erweiterten Reisefunktionen folgen. Der Fortschritt steht in der [Roadmap](docs/DEVELOPMENT_ROADMAP.md).

## Installation und Start

Voraussetzung: Node.js 22.12 oder neuer (22er- oder 24er-Reihe).

```bash
npm ci
npm run dev
```

Die App läuft danach unter <http://localhost:3000>. Sie braucht eine Supabase-Datenbank: Die Variablen aus `.env.example` kommen nach `.env.local`, Näheres im [Entwicklungsleitfaden](docs/ENTWICKLUNG.md).

## Befehle

| Befehl              | Zweck                                              |
| ------------------- | -------------------------------------------------- |
| `npm run dev`       | Entwicklungsserver                                 |
| `npm run build`     | Produktions-Build                                  |
| `npm start`         | Gebauten Stand starten                             |
| `npm test`          | Unit- und Integrationstests (Vitest)               |
| `npm run test:e2e`  | Abläufe im Browser gegen die lokale Datenbank      |
| `npm run lint`      | ESLint, einschließlich der Schichtregeln           |
| `npm run typecheck` | TypeScript-Prüfung                                 |
| `npm run format`    | Dateien mit Prettier formatieren                   |
| `npm run check`     | Alle Prüfungen nacheinander, vor jedem Push nutzen |

## Ordnerstruktur

```text
.claude/skills/     Sieben Claude Skills mit Arbeitsanweisungen
docs/               Lastenheft, Aufträge, Architektur, ADRs
public/             Statische Dateien
scripts/            Werkzeuge außerhalb der App (z. B. Kartenpakete bauen)
src/app/            Routen, Layouts und API-Endpunkte
src/features/       Ein Ordner je Fachmodul (Reisen, Orte, Karte ...)
src/services/       Anbindung von Supabase, Karten, KI und lokaler Datenbank
src/domain/         Reine Fachregeln ohne Framework
src/components/     Gemeinsame UI-Bausteine (ui/ für shadcn/ui)
src/lib/            Kleine technische Helfer
supabase/           Migrationen und Datenbanktests
tests/              Integrations- und End-to-End-Tests
```

## Dokumentation

- [Lastenheft](docs/Lastenheft.md) und [Aufträge](docs/auftraege/README.md)
- [Architektur](docs/ARCHITECTURE.md), [Datenmodell](docs/DATA_MODEL.md), [API-Design](docs/API_DESIGN.md)
- [Architekturentscheidungen (ADR)](docs/adr/README.md)
- [Entwicklungsleitfaden](docs/ENTWICKLUNG.md) und [Roadmap](docs/DEVELOPMENT_ROADMAP.md)

## Datenschutz

Dieses Repository ist öffentlich. Namen, Buchungsdaten, private Reiseunterlagen und Zugangsschlüssel gehören nicht hinein. Der Ordner `privat/` und alle `.env`-Dateien sind von Git ausgeschlossen.

## Lizenz

Siehe [LICENSE](LICENSE).
