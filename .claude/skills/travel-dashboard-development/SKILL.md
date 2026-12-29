---
name: travel-dashboard-development
description: Arbeitsweise für die Entwicklung des Personal Travel Dashboard mit Next.js, Supabase, Dexie und MapLibre. Verwenden, wenn in diesem Repository Code, Migrationen, Tests oder Architektur-Dokumente geschrieben, geändert oder geprüft werden, besonders bei der Umsetzung eines Auftrags.
---

# Entwicklung des Travel Dashboard

## Ablauf

1. **Einordnen:** Auftrag in `docs/auftraege/`, die passenden Abschnitte im Lastenheft und die betroffenen ADRs lesen.
2. **Offene Entscheidungen** in `docs/DEVELOPMENT_ROADMAP.md` prüfen. Was den Auftrag blockiert, vor dem Bauen klären.
3. **Aktuelle Dokumentation lesen,** für Next.js unter `node_modules/next/dist/docs/`. Keine API aus dem Gedächtnis verwenden.
4. **In kleinen, lauffähigen Schritten bauen,** beginnend bei Datenbank und Rechten, dann Service, Feature, Route.
5. **Tests mitschreiben,** auch für verbotene Zugriffe und Fehlerfälle.
6. **`npm run check` ausführen** und bei Oberflächen in Handy- und Desktopbreite ansehen.
7. **Dokumente nachziehen:** Roadmap, Datenmodell, API-Design, bei Abweichungen ein ADR.

## Regeln je Bereich

**Code**

- Schichten `app > features > services > domain` einhalten. Eine ESLint-Ausnahme ist keine Lösung.
- Kein `any`. Daten von außen (Formulare, API, KI, Dateien) an der Grenze gegen ein Schema prüfen.
- Serverseitige Module mit Schlüsseln beginnen mit `import "server-only"`.
- Lade-, Fehler- und Leerzustand gehören zu jeder Ansicht, dazu der Zustand ohne Verbindung.

**Datenbank**

- Jede neue Tabelle bekommt in derselben Migration RLS, Policies, Indizes und Tests.
- Policies für Lesen, Anlegen, Ändern und Löschen getrennt schreiben. Beim Ändern `using` und `with check` setzen.
- Private Daten nie nur in der Oberfläche ausblenden.
- Funktionen mit `security definer` setzen `search_path` fest und prüfen den Benutzer.
- Typen nach jeder Migration neu erzeugen.

**Offline**

- Features greifen nur über Repositories auf Daten zu, nie direkt auf Supabase oder Dexie.
- Eine Änderung und ihr Eintrag in der Warteschlange stehen in derselben Dexie-Transaktion.
- Offline erst als fertig melden, wenn ein Neustart im Flugmodus geprüft ist.

**KI**

- Schreibende Werkzeuge erzeugen nur Vorschläge (ADR 0006).
- Benutzer und Reise kommen aus der Sitzung, nie aus Parametern des Modells.

## Pflichttests

| Bereich         | Mindestens zu testen                                       |
| --------------- | ---------------------------------------------------------- |
| Tabelle         | Owner, Editor, Viewer, Fremder, nicht angemeldet           |
| Private Daten   | Ein anderes Mitglied und der Owner sehen sie nicht         |
| Synchronisation | Doppelt gesendeter Vorgang, Konflikt, Abbruch in der Mitte |
| KI-Werkzeug     | Fremde ID, ungültige Eingabe, Ausführung ohne Bestätigung  |
| Oberfläche      | Tastatur, Handybreite, Fehlerfall                          |

## Bericht am Ende

Nennen, was umgesetzt ist, was geprüft wurde und mit welchem Ergebnis, und was fehlt. Nicht ausgeführte Tests als nicht ausgeführt bezeichnen. „Fertig“ gilt erst, wenn die Abnahmekriterien des Auftrags getestet sind.

## Öffentliches Repository

Vor jedem Commit prüfen: keine Schlüssel, keine echten Namen oder E-Mail-Adressen, keine Buchungen, keine privaten Tracks oder Fotos. Testdaten sind erfunden und nutzen Adressen unter `example.com`.
