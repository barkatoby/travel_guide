# Datenmodell

Entwurf für [Auftrag 1](auftraege/Auftrag_1.md). Es gibt noch keine Migration. Verbindlich wird das Modell mit der ersten Migration.

## Regeln für alle Tabellen

- Primärschlüssel `id uuid`. Bei synchronisierten Tabellen vergibt ihn der Client, damit Datensätze offline entstehen können.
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
  trip_days ||--o{ activities : ""
  places ||--o| accommodations : ""
  trips ||--o{ bookings : ""
  trips ||--o{ expenses : ""
  expenses ||--o{ expense_shares : ""
  trips ||--o{ notes : ""
  trips ||--o{ journal_entries : ""
  journal_entries ||--o{ media : ""
  trips ||--o{ ai_research_jobs : ""
  ai_research_jobs ||--o{ ai_action_proposals : ""
```

## Tabellen aus dem Lastenheft

| Tabelle            | Wichtigste Felder                                                                                                                                                 |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `profiles`         | `id` gleich `auth.users.id`, Anzeigename, Sprache, Standardwährung                                                                                                |
| `trips`            | Name, Beschreibung, Start, Ende, Reiseart, Titelbild, Budget, Währung, Status, Ländercodes                                                                        |
| `trip_members`     | `trip_id`, `user_id`, `role` (owner, editor, viewer), eindeutig je Paar                                                                                           |
| `trip_invitations` | `trip_id`, Rolle, Hash des Tokens, optional E-Mail, Ablauf, angenommen, widerrufen                                                                                |
| `regions`          | Name, Ländercode, Fläche, übergeordnete Region                                                                                                                    |
| `trip_days`        | `trip_id`, Datum, Position, Überschrift, Start-, Ziel- und Übernachtungsort, Notizen                                                                              |
| `places`           | Name, Beschreibung, Kategorie, Position, Adresse, Land, Region, Kontakt, Preis, Öffnungszeiten, Saison, Prüfstatus, Prüfdatum, Vertrauenswürdigkeit, `created_by` |
| `place_categories` | Schlüssel, Bezeichnung, Symbol, übergeordnete Kategorie                                                                                                           |
| `trip_places`      | `trip_id`, `place_id`, Planungsstatus, optional Reisetag und Position                                                                                             |
| `routes`           | `trip_day_id`, Art (geplant, alternativ, tatsächlich), Verlauf, Meter, Sekunden, Quelle der Berechnung                                                            |
| `route_stops`      | `route_id`, `place_id` oder Position, Reihenfolge, Aufenthaltsdauer                                                                                               |
| `activities`       | `trip_id`, optional Reisetag und Ort, Art, Zeit, bei Wanderungen Distanz, Höhenmeter, Dauer, Schwierigkeit mit Skala                                              |
| `accommodations`   | `place_id`, Art, Ausstattung, Zufahrt, Fahrzeugmaße, Reservierung, Saison                                                                                         |
| `bookings`         | `trip_id`, Bezug, Zeitraum, Status, Preis, Buchungsnummer                                                                                                         |
| `sources`          | `place_id`, URL, Herausgeber, Abrufdatum, belegte Felder, amtliche Quelle ja/nein                                                                                 |
| `expenses`         | `trip_id`, Kategorie, Betrag, Währung, Wechselkurs, Datum, bezahlt von, gemeinsam oder persönlich                                                                 |
| `journal_entries`  | `trip_id`, Text, Zeitpunkt, Position, Reisetag, Ort, Autor, Sichtbarkeit                                                                                          |
| `offline_packages` | Name, Version, Abdeckung, Zoomstufen, Größe, SHA-256 je Datei, Lizenzhinweis                                                                                      |
| `sync_operations`  | Vom Client vergebene Vorgangs-ID, Benutzer, Tabelle, Datensatz, Basisversion, Ergebnis                                                                            |
| `ai_research_jobs` | `trip_id`, Benutzer, Auftrag, Status, Ergebnis, Tokenverbrauch                                                                                                    |

## Ergänzte Tabellen

| Tabelle               | Warum sie nötig ist                                                            |
| --------------------- | ------------------------------------------------------------------------------ |
| `trip_regions`        | Eine Reise kann mehrere Regionen haben und umgekehrt                           |
| `place_user_data`     | Private Notiz, Favorit und Bewertung je Benutzer, getrennt vom gemeinsamen Ort |
| `notes`               | Gemeinsame und private Notizen zu Reise, Tag oder Ort                          |
| `expense_shares`      | Kosten je Teilnehmer                                                           |
| `media`               | Fotos und GPX-Dateien mit Speicherpfad und Upload-Status                       |
| `ai_action_proposals` | Vorschläge der KI, die auf Bestätigung warten                                  |
| `audit_log`           | Protokoll wichtiger Änderungen (Lastenheft 7)                                  |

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

**Orte** sind sichtbar, wenn man sie angelegt hat oder Mitglied einer Reise ist, die sie enthält. Ändern dürfen sie der Ersteller sowie Owner und Editoren einer solchen Reise.

Dabei gelten zwei Schutzregeln:

- Einen Ort einer Reise zuordnen darf nur, wer ihn bereits sehen kann. Sonst könnte jemand mit einer geratenen ID fremde Orte in die eigene Reise holen und lesen.
- `trip_id`, `created_by` und `user_id` sind nach dem Anlegen unveränderlich. Sonst ließe sich ein Datensatz in eine andere Reise verschieben.

Eine Reise behält immer mindestens einen Owner. Einladungstoken werden nur als Hash gespeichert.

## Synchronisation

**Senden:** Der Client schickt Vorgänge mit eigener ID, Basisversion und geänderten Feldern an eine Datenbankfunktion. Ein bereits bekannter Vorgang wird nicht erneut ausgeführt. Stimmt die Basisversion nicht mit der Version auf dem Server überein, meldet die Funktion einen Konflikt und ändert nichts.

**Abrufen:** Der Client merkt sich die älteste beim letzten Abruf noch laufende Transaktion (`pg_snapshot_xmin`) und holt alles ab dieser `change_xid`. Ein Vergleich über `updated_at` würde Änderungen übersehen, deren Transaktion später endet. Doppelt gelieferte Zeilen sind unschädlich.

Zwei Fälle deckt der schrittweise Abruf nicht ab:

- Neuer Zugriff auf alte Daten, etwa nach Beitritt oder Zuordnung eines bestehenden Ortes: Diese Reise oder dieser Ort wird vollständig geladen.
- Entzogener Zugriff: Der Client vergleicht die Liste seiner Reisen und entfernt lokale Daten, die nicht mehr dazugehören.

Nach dem Einspielen eines Backups in eine neue Datenbank sind Transaktionsnummern nicht mehr vergleichbar. Dann laden alle Geräte neu.
