# Architektur

Dieses Dokument beschreibt den Zielaufbau. Was davon umgesetzt ist, steht in der [Roadmap](DEVELOPMENT_ROADMAP.md). Die Begründungen stehen in den [ADRs](adr/README.md).

## Überblick

```mermaid
flowchart LR
  subgraph Browser
    UI[Oberfläche] --> Repo[Repositories]
    Repo --> Dexie[(IndexedDB)]
    Sync[Synchronisation] --> Dexie
    Karte[MapLibre] --> Pakete[(Kartenkacheln in IndexedDB)]
    SW[Service Worker]
  end
  subgraph Netlify
    API[Next.js Route Handler]
  end
  subgraph Supabase
    Auth
    DB[(PostgreSQL + PostGIS mit RLS)]
    Storage[(Private Buckets)]
  end
  Sync --> DB
  UI --> API
  UI --> Auth
  API --> DB
  API --> Claude[Claude API]
  UI --> Wetter[Open-Meteo und RainViewer]
  Pakete -. Download .-> Storage
```

## Schichten

| Schicht     | Ordner              | Aufgabe                         | Darf importieren                  |
| ----------- | ------------------- | ------------------------------- | --------------------------------- |
| Routen      | `src/app`           | URLs, Layouts, Route Handler    | alle anderen                      |
| Features    | `src/features`      | Oberfläche und Abläufe je Modul | services, domain, components, lib |
| Services    | `src/services`      | Anbindung externer Systeme      | domain, lib                       |
| Domain      | `src/domain`        | Reine Fachregeln und Typen      | nur domain                        |
| Gemeinsames | `components`, `lib` | Fachfreie Bausteine             | keine Schicht mit Fachlogik       |

ESLint bricht ab, wenn `domain`, `services`, `features`, `components` oder `lib` gegen diese Richtung importieren.

## Datenzugriff

Features lesen und schreiben ausschließlich über Repositories in `src/services/data`. Sie lesen aus Dexie, und die Synchronisation gleicht mit dem Server ab ([Offline-Betrieb](OFFLINE.md)). Nur Vorgänge, die der Server allein ausführen kann, gehen direkt an Supabase. Daraus folgt: Ansichten mit Reisedaten sind Client Components, denn auf dem Server gerenderte Seiten sind ohne Verbindung nicht verfügbar ([ADR 0004](adr/0004-offline-und-synchronisation.md)).

Next.js speichert mit `cacheComponents` nur, was ausdrücklich mit `use cache` markiert ist. Nutzerbezogene Daten bekommen diese Markierung nicht.

## Sicherheit

- Die Datenbank entscheidet über jeden Zugriff ([ADR 0003](adr/0003-berechtigungen-in-der-datenbank.md)). Oberfläche und API prüfen zusätzlich, ersetzen RLS aber nicht.
- Route Handler arbeiten mit der Sitzung des Benutzers, nicht mit dem Secret Key. Ausnahmen, etwa der Versand von Einladungen, werden einzeln begründet.
- Die Identität auf dem Server kommt aus `supabase.auth.getClaims()`, das die Signatur prüft. `getSession()` ist dafür nicht geeignet.
- Jede Eingabe an einem Route Handler wird gegen ein Schema geprüft.
- Beim Abmelden werden lokale Reisedaten gelöscht. Vorher warnt die App, falls noch Änderungen auf die Übertragung warten. Dasselbe gilt, wenn der Server die Sitzung beendet, dann ohne Rückfrage (ADR 0019).
- Alle Antworten tragen Schutz-Header, darunter eine Content-Security-Policy (`src/lib/security-headers.ts`). Ein neuer externer Dienst muss dort eingetragen werden, sonst blockiert ihn der Browser.
- Lokale Daten sind nur durch die Gerätesperre geschützt. Das gehört in die Hinweise für Benutzer.

## Sitzung und Oberfläche

Die Anmeldung läuft im Browser mit `supabase-js`; die Sitzung liegt im lokalen Speicher des Geräts. Seiten werden ohne Nutzerdaten vorgerendert, alle Daten lädt der Browser. So bleibt die App-Hülle offline nutzbar (Auftrag 4). Route Handler (ab Auftrag 5) bekommen das Zugriffstoken im `Authorization`-Header und prüfen es mit `getClaims()`. Weil Skripte der Seite das Token lesen können, lädt die App keine fremden Skripte und gibt Eingaben nie als HTML aus.

Die Oberfläche prüft Rollen nur zur Bedienung. Ein Menüpunkt erscheint, sobald sein Bereich funktioniert.

## Karte

Ein Adapter in `src/services/maps` liefert Stil, Quellen und Lizenzhinweise. Die Karte selbst kennt den Anbieter nicht. Online kommt der Stil von OpenFreeMap ([ADR 0007](adr/0007-online-karte.md), [Karten](KARTEN.md)), offline die gespeicherten Kacheln ([ADR 0010](adr/0010-offline-kacheln.md)).

## KI-Assistent

Claude läuft nur auf dem Server und sieht Daten nur über festgelegte Werkzeuge mit den Rechten des angemeldeten Benutzers. Werkzeuge mit Schreibwirkung legen einen Vorschlag an, den der Benutzer bestätigt ([ADR 0006](adr/0006-ki-schreibaktionen.md)). Fällt die KI aus, funktioniert der Rest der App weiter.

## Umgebungen

| Umgebung   | App             | Datenbank                |
| ---------- | --------------- | ------------------------ |
| Lokal      | `npm run dev`   | Supabase CLI             |
| Vorschau   | Netlify Preview | eigenes Supabase-Projekt |
| Produktion | Netlify         | eigenes Supabase-Projekt |

Vorschau und Produktion teilen sich nie eine Datenbank. Bisher gibt es nur die Produktion bei Netlify ([ADR 0020](adr/0020-hosting-netlify.md)), die Trennung ist noch offen.
