# 0017: Reisepläne kommen als Datei über den Server in die App

- Status: angenommen
- Datum: 2026-12-30

## Kontext

Routen und Reisen sollen mit Claude geplant und in die App übernommen werden. Bestehende und abgeschlossene Einträge dürfen nur mit Zustimmung überschrieben werden.

## Entscheidung

- Ein eigenes Format `travel-guide-plan` ([IMPORTFORMAT.md](../IMPORTFORMAT.md)).
- Ein Route Handler prüft die Datei, liest mit dem Token des Benutzers und liefert eine Vorschau. Gespeichert wird nur, was mit passendem Stempel bestätigt ist, über `import_trip_plan` in einer Transaktion (`security invoker`, RLS gilt).
- Claude schreibt nicht selbst in die Datenbank: Dort ließe sich die Zustimmung nicht erzwingen.

## Folgen

- Der Import braucht Netz; offene Offline-Änderungen werden vorher übertragen.
- Auch die Recherche-Datei für Orte hat Änderungen jetzt abgewählt.
- Claude sieht den vorhandenen Plan beim Schreiben nicht. Ein Export im selben Format wäre der nächste Schritt.
