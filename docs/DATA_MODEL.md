# Datenmodell

Stand nach [Auftrag 1](auftraege/Auftrag_1.md). Verbindlich sind die Migrationen in `supabase/migrations/`. Die daraus erzeugten TypeScript-Typen liegen in `src/services/supabase/database.types.ts`.

## Regeln für alle Tabellen

- Primärschlüssel `id uuid`. Bei synchronisierten Tabellen kann ihn der Client vergeben, damit Datensätze offline entstehen können.
- Zeitpunkte als `timestamptz`, Reisetage als `date` (ein Reisetag hängt nicht von einer Zeitzone ab).
- Geldbeträge als `numeric` mit eigener Spalte für die ISO-4217-Währung.
- Länder als ISO-3166-1-Code. Es gibt keine länderspezifischen Spalten.
- Punkte als `geometry(Point, 4326)`, Strecken als `geometry(LineString, 4326)`, jeweils mit GiST-Index. Entfernungen in Metern werden über `geography` berechnet.
- Entfernungen in Metern, Dauern in Sekunden speichern. Einheiten entstehen erst in der Anzeige.
- RLS ist auf jeder Tabelle aktiv. Fremdschlüssel und Spalten in Policies sind indiziert.

Synchronisierte Tabellen erhalten zusätzlich:

| Spalte       | Bedeutung                                                                |
| ------------ | ------------------------------------------------------------------------ |
| `version`    | Ganzzahl, vom Server je Änderung erhöht, Grundlage der Konflikterkennung |
| `updated_at` | Zeitpunkt der letzten Änderung, vom Server gesetzt                       |
| `updated_by` | Benutzer der letzten Änderung                                            |
| `deleted_at` | Löschmarkierung, damit andere Geräte die Löschung erfahren               |
| `change_xid` | Transaktionsnummer der letzten Änderung, Grundlage des Abrufs            |

Diese Spalten setzt ein Trigger, Angaben des Clients werden verworfen. Synchronisiert sind `profiles`, `trips`, `trip_members`, `trip_regions`, `places`, `trip_days`, `trip_places`, `place_user_data`, `accommodations`, `sources`, `routes`, `route_stops`, `activities`, `bookings`, `expenses`, `expense_shares`, `notes`, `journal_entries`, `media` `checklist_items` und `vehicles`. Auf ihnen gibt es kein `delete` für angemeldete Benutzer. Ausnahmen: Der Owner kann eine Reise samt Inhalt endgültig löschen, und eine Mitgliedschaft wird beim Entfernen oder Austreten gelöscht.

`sync_status` steht nur in der lokalen Datenbank, denn er beschreibt den Zustand eines Geräts.

## Beziehungen

```mermaid
erDiagram
  profiles ||--o{ trip_members : ""
  trips ||--o{ trip_members : ""
  trips ||--o{ trip_invitations : ""
  trips }o--o{ regions : trip_regions
  trips ||--o{ trip_days : ""
  trips ||--o{ trip_places : ""
  places ||--o{ trip_places : ""
  place_categories ||--o{ places : ""
  places ||--o{ place_user_data : ""
  places ||--o{ sources : ""
  trip_days ||--o{ routes : ""
  routes ||--o{ route_stops : ""
  places |o--o{ route_stops : ""
  trips ||--o{ activities : ""
  trip_days |o--o{ activities : ""
  places ||--o| accommodations : ""
  trips ||--o{ bookings : ""
  trips ||--o{ expenses : ""
  expenses ||--o{ expense_shares : ""
  trips ||--o{ notes : ""
  trips ||--o{ journal_entries : ""
  trips ||--o{ media : ""
  journal_entries |o--o{ media : ""
  trips ||--o{ audit_log : ""
  profiles ||--o{ sync_operations : ""
  trips ||--o{ ai_research_jobs : ""
  ai_research_jobs ||--o{ ai_action_proposals : ""
```

## Tabellen aus dem Lastenheft

| Tabelle            | Wichtigste Felder                                                                                                                                                                                                                                                                                       |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `profiles`         | `id` gleich `auth.users.id`, Anzeigename, Sprache, Standardwährung. Entsteht mit dem Konto                                                                                                                                                                                                              |
| `trips`            | Name, Beschreibung, Start, Ende, Reiseart, Titelbild, Budget, Budget je Kategorie, Währung, Status, Ländercodes, `created_by`                                                                                                                                                                           |
| `trip_members`     | `trip_id`, `user_id`, `role` (owner, editor, viewer), eindeutig je Paar                                                                                                                                                                                                                                 |
| `trip_invitations` | `trip_id`, Rolle (editor, viewer), Hash des Tokens, optional E-Mail, Ablauf, angenommen, widerrufen                                                                                                                                                                                                     |
| `regions`          | Name, Ländercode, Fläche, übergeordnete Region. Stammdaten, für Benutzer nur lesbar                                                                                                                                                                                                                     |
| `trip_days`        | `trip_id`, Datum, Position, Überschrift, Start-, Ziel- und Übernachtungsort, Notizen                                                                                                                                                                                                                    |
| `places`           | Name, Beschreibung, Kategorie, Position (optional), Adresse, Land, Region, Kontakt, Preis, Öffnungszeiten, Saison, Regionsname, Prüfstatus, Prüfdatum, Vertrauenswürdigkeit, recherchierte Einschätzung mit Datum und Sternen, Art der Aktivität, Kennzeichen Freistehplatz (`wild_spot`), `created_by` |
| `place_categories` | Schlüssel, Bezeichnung, Symbol, übergeordnete Kategorie. Stammdaten                                                                                                                                                                                                                                     |
| `trip_places`      | `trip_id`, `place_id`, Planungsstatus, optional Reisetag, Position                                                                                                                                                                                                                                      |
| `routes`           | `trip_id`, Reisetag, Art (geplant, alternativ, tatsächlich), Verlauf, Meter, Sekunden, Quelle der Berechnung, bei GPX-Import die Aktivität                                                                                                                                                              |
| `vehicles`         | Besitzer, Name, Maße, Dachaufbau, Anhänger, gewähltes Modell, eigene Reifen und Drücke, Verbrauch und Tankgröße; nur für den Besitzer sichtbar. Die Reise hält in `trips.vehicle` eine Kopie der wirksamen Werte                                                                                        |
| `route_stops`      | `trip_id`, `route_id`, Ort oder Position, Reihenfolge, Aufenthaltsdauer                                                                                                                                                                                                                                 |
| `activities`       | `trip_id`, optional Reisetag und Ort, Art, Titel, Zeit, Distanz, Höhenmeter, Dauer, Schwierigkeit mit Skala, Start, Ziel, Saison, Sicherheitshinweise, Verlauf mit Höhen (höchstens 2001 Punkte)                                                                                                        |
| `accommodations`   | `place_id` (höchstens eine je Ort), Art, Ausstattung, Zufahrt, Fahrzeugmaße, Reservierung, Saison                                                                                                                                                                                                       |
| `bookings`         | `trip_id`, optional Reisetag und Ort, Art, Titel, Zeitraum, Status, Preis, Währung, Buchungsnummer, Link (nur http/https)                                                                                                                                                                               |
| `sources`          | `place_id`, URL, Herausgeber, Abrufdatum, belegte Felder, amtliche Quelle ja/nein                                                                                                                                                                                                                       |
| `expenses`         | `trip_id`, Kategorie, Betrag, Währung, Wechselkurs, Datum, bezahlt von, Sichtbarkeit, Rückzahlung ja/nein, optional bezahlte Buchung                                                                                                                                                                    |
| `journal_entries`  | `trip_id`, Text, Zeitpunkt, Position, Reisetag, Ort, Autor, Sichtbarkeit                                                                                                                                                                                                                                |
| `offline_packages` | Name, Version, Abdeckung, Zoomstufen, Größe, Dateien mit SHA-256, Lizenzhinweis. Stammdaten                                                                                                                                                                                                             |
| `sync_operations`  | Vom Client vergebene Vorgangs-ID, Benutzer, Tabelle, Datensatz, Basisversion, Ergebnis                                                                                                                                                                                                                  |
| `ai_research_jobs` | `trip_id`, Benutzer, Auftrag, Status, Ergebnis, Tokenverbrauch. Nur für den Auftraggeber sichtbar                                                                                                                                                                                                       |

Gefahrene Etappen liegen als `routes` mit Art „tatsächlich“ und den besuchten Orten in `route_stops` vor, höchstens eine je Reisetag (ADR 0014).

## Ergänzte Tabellen

| Tabelle               | Warum sie nötig ist                                                                                                                                                                                    |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `checklist_items`     | Packliste und offene Punkte je Reise: Art, Gruppe, Titel, erledigt                                                                                                                                     |
| `trip_regions`        | Eine Reise kann mehrere Regionen haben und umgekehrt                                                                                                                                                   |
| `place_user_data`     | Private Notiz, Favorit und Bewertung je Benutzer, getrennt vom gemeinsamen Ort                                                                                                                         |
| `notes`               | Gemeinsame und private Notizen zu Reise, Tag oder Ort                                                                                                                                                  |
| `expense_shares`      | Anteil je Teilnehmer, bei Aufteilung in Prozent auch der Prozentsatz                                                                                                                                   |
| `media`               | Fotos, GPX-Dateien und Dokumente mit Speicherpfad und Upload-Status                                                                                                                                    |
| `ai_action_proposals` | Vorschläge der KI, die auf Bestätigung warten; für neue Reisen ohne `trip_id`. Nur für den Auftraggeber sichtbar. Verbundene Apps ([ADR 0021](adr/0021-claude-connector.md)) dürfen nur hier schreiben |
| `audit_log`           | Änderungen an Mitgliedern und Einladungen (Lastenheft 7). Nur für den Owner lesbar                                                                                                                     |

Verweise zwischen Reisedaten (Reisetag, Route, Ausgabe, Journaleintrag) laufen über zusammengesetzte Fremdschlüssel mit `trip_id`. Ein Datensatz kann so nicht auf Daten einer anderen Reise zeigen.

## Abweichung: Status eines Ortes

Das Lastenheft (3.4) nennt eine gemeinsame Statusliste. Sie mischt zwei Fragen: ob die Angaben geprüft sind und was eine Reise mit dem Ort vorhat. Ein Ort kann verifiziert und in einer Reise geplant, in einer anderen schon besucht sein. Deshalb gibt es zwei Felder:

- `places.verification_status`: ungeprüft, recherchiert, verifiziert
- `trip_places.planning_status`: vorgemerkt, geplant, besucht, nicht mehr relevant

## Rechte

| Bereich                       | Owner | Editor | Viewer | Andere |
| ----------------------------- | ----- | ------ | ------ | ------ |
| Gemeinsame Reisedaten lesen   | ja    | ja     | ja     | nein   |
| Gemeinsame Reisedaten ändern  | ja    | ja     | nein   | nein   |
| Mitglieder und Einladungen    | ja    | nein   | nein   | nein   |
| Reise löschen                 | ja    | nein   | nein   | nein   |
| Private Daten eines Mitglieds | nein  | nein   | nein   | nein   |

Private Daten sieht und ändert nur, wer sie angelegt hat, auch der Owner nicht.

**Orte** gehören zu höchstens einer Reise ([ADR 0009](adr/0009-orte-je-reise.md)). Sie sind sichtbar, wenn man Mitglied einer Reise ist, die sie enthält, oder wenn man sie angelegt hat und sie zu keiner Reise oder zu einer eigenen gehören. Ändern darf sie, wer in keiner Reise mit diesem Ort nur Viewer ist und außerdem

- in einer Reise mit diesem Ort Owner oder Editor ist, oder
- den Ort angelegt hat, solange er in keiner Reise liegt und nicht zu einer fremden Reise gehört.

Dasselbe gilt für Unterkunftsdaten und Quellen eines Ortes. Wer einen Ort in eine weitere Reise übernimmt, erhält eine Kopie.

Schutzregeln:

- Einen Ort einer Reise zuordnen darf nur, wer ihn ändern darf. Sonst könnte sich jemand über eine eigene Reise Rechte an einem fremden Ort verschaffen.
- Reisetage, Routenstopps, Aktivitäten und Buchungen dürfen nur Orte nennen, die zur Reise gehören. Private Einträge dürfen auf jeden sichtbaren Ort zeigen.
- `trip_id`, `place_id`, `created_by` und `user_id` sind nach dem Anlegen unveränderlich. So wandert kein Datensatz in eine andere Reise.
- Privates darf der Ersteller teilen. Geteiltes wird nicht wieder privat, weil andere Geräte es schon geladen haben.
- Eine Reise behält immer mindestens einen Owner. Nur ein Owner kann sie löschen oder als gelöscht markieren.
- Einladungstoken werden nur als Hash gespeichert. Sie gelten einmal, höchstens 30 Tage, und sind widerrufbar. Ist eine E-Mail-Adresse hinterlegt, kann nur das Konto mit dieser bestätigten Adresse annehmen.
- Wer eine Reise verlässt, verliert auch den Zugriff auf die eigenen privaten Einträge darin.
- Wird ein Konto gelöscht, verschwinden seine privaten Einträge und die Reisen, die niemand sonst nutzt. Gemeinsame Einträge bleiben. Wer als einziger Owner eine Reise mit weiteren Mitgliedern hat, muss vorher einen zweiten Owner bestimmen.

Die Tests in `supabase/tests/` prüfen diese Regeln.

## Noch nicht umgesetzt

- Fotos liegen im privaten Bucket `media` unter `<reise>/<id>.jpg`, höchstens 10 MB, nur JPEG. Lesen, Hochladen und Löschen richten sich nach der Zeile in `media`. Die App verkleinert Bilder vor dem Speichern und entfernt damit die Aufnahmedaten samt Standort.
- Fotos eines Ortes (`media.place_id`) liegen in der Reise des Ortes. Eine Kopie des Ortes oder der Reise übernimmt sie nicht. `places.region` ist ein freier Name.
- Wird ein Konto oder eine Reise endgültig gelöscht, verschwinden die Zeilen, die Dateien im Bucket bleiben liegen. `scripts/cleanup-storage.mjs` findet sie und löscht sie mit `--delete`; der Lauf wird von Hand gestartet. Die App selbst löscht Reisen nur mit Löschmarkierung.
- `trip_regions` nennt eine Region frei mit `name`; der Verweis auf `regions` ist optional.
- `duplicate_trip` entsteht mit den Reiseansichten.
- Die App liest und schreibt über `pull_changes` und `apply_sync_operations`. Ohne die Migration `20261229100000_sync.sql` lädt sie keine Daten.
- Den Tokenverbrauch in `ai_research_jobs` kann der Benutzer derzeit selbst ändern. Ein Limit in Auftrag 5 darf sich nicht allein darauf stützen.

## Synchronisation

**Senden:** Der Client schickt Vorgänge mit eigener ID, Basisversion und geänderten Feldern an `apply_sync_operations`. Jeder Vorgang meldet `applied`, `conflict` (mit dem Stand des Servers), `not_found` oder `rejected`. Reisen entstehen weiterhin nur über `create_trip`, also nicht offline. Ein bereits bekannter Vorgang wird nicht erneut ausgeführt. Stimmt die Basisversion nicht mit der Version auf dem Server überein, meldet die Funktion einen Konflikt und ändert nichts.

**Abrufen** über `pull_changes`: Der Client merkt sich die älteste beim letzten Abruf noch laufende Transaktion (`pg_snapshot_xmin`) und holt alles ab dieser `change_xid`. Ein Vergleich über `updated_at` würde Änderungen übersehen, deren Transaktion später endet. Doppelt gelieferte Zeilen sind unschädlich.

Zwei Fälle deckt der schrittweise Abruf nicht ab:

- Neuer Zugriff auf alte Daten, etwa nach Beitritt oder Zuordnung eines bestehenden Ortes: Diese Reise oder dieser Ort wird vollständig geladen.
- Entzogener Zugriff: Der Client vergleicht die Liste seiner Reisen und entfernt lokale Daten, die nicht mehr dazugehören.

Nach dem Einspielen eines Backups in eine neue Datenbank sind Transaktionsnummern nicht mehr vergleichbar. Dann laden alle Geräte neu.
