# Importformat für Reisen und Routen

`travel-guide-plan`, Version 1. Eine UTF-8-JSON-Datei für eine Route (ein Tag) bis zur ganzen Reise. Maßgeblich ist das Schema in `src/domain/plan-file.ts`. Ein vollständiges Beispiel liegt in [`tests/fixtures/plan-example.json`](../tests/fixtures/plan-example.json).

Prüfen: `npm run plan:check -- <datei.json>`

## Aufbau

| Feld                                                                           | Inhalt                                                     |
| ------------------------------------------------------------------------------ | ---------------------------------------------------------- |
| `format`, `version`                                                            | `"travel-guide-plan"`, `1`                                 |
| `trip.name`                                                                    | Pflicht, bis 200 Zeichen                                   |
| `trip.description`, `start_date`, `currency`, `country_codes`, `route_profile` | wahlweise; `route_profile` ist `fast`, `eco` oder `scenic` |
| `trip.budget_plan`                                                             | wahlweise: geplantes Budget je Kategorie in Euro           |
| `places[]`                                                                     | Orte, die die Tage nennen                                  |
| `days[]`                                                                       | 1 bis 100 Tage in Reihenfolge, ohne Datum                  |

### Budget

`trip.budget_plan` ist ein Objekt wie `{"fuel": 400, "camping": 250}` mit den Schlüsseln `fuel`, `ferry`, `toll`, `camping`, `accommodation`, `food`, `activity`, `other`. Die Werte sind Zahlen ab 0 in Euro. Die App zeigt die Summe als Budget der Reise, je Kategorie bleibt es in der App bearbeitbar. In einer bestehenden Reise ist ein abweichender Plan oder ein Ersatz für das Gesamtbudget eine Änderung; Kategorien, die die Datei nicht nennt, bleiben.

### Ort

`ref` (Name innerhalb der Datei) und `name` sind Pflicht. Wahlweise: `id` (vorhandener Ort der Reise), `category` (`sight`, `nature`, `accommodation`, `camping`, `activity`, `food`, `supply`, `transport`, `other`), `location` (`lat`, `lon`, `source_url`), `country_code`, `summary`, `researched_at`, `confidence` (`high`, `medium`, `low`), `rating` (1 bis 5, Claudes Einschätzung, nie Sterne eines Portals), `wild_spot` (`true` für einen Freistehplatz; `false` oder weggelassen ändert nichts), `activity` (`hiking`, `mountaineering`, `kayak`, `rafting`, `canyoning`, `riding`, `whale_watching`, `cycling`, `fishing`, `sightseeing`, `nature`, `other`), `sources[]` (`url`, `publisher`, `retrieved_at`, `official`).

- Koordinaten gibt es nur mit Quelle.
- Eine `summary` braucht `researched_at` und mindestens eine Quelle.
- `rating` braucht eine `summary`.
- Ein Ort ohne Lage wird übernommen, fehlt aber in der Route.

### Tag

Alle Felder wahlweise: `title`, `notes`, `start`, `stops[]`, `end`, `overnight`, `rain_alternative` (Werte sind `ref`), `route` (`profile`, `avoid_ferries`, `use_unpaved`).

- Ein Ort ist je Reise höchstens an einem Tag Zwischenstopp. Start, Ziel, Übernachtung und Plan B dürfen sich wiederholen.
- Je Tag höchstens 20 Stationen, der Start vom Vortag zählt mit.

Grenzen: 1 MB, 200 Orte, 100 Tage. Straßenlinien, Kilometer und Zeiten stehen nicht in der Datei, die App berechnet sie.

## Import

In der Reiseliste entsteht eine neue Reise, in der Tagesplanung einer Reise wird in sie importiert. Die Vorschau verlangt ein Datum für den ersten Tag.

- Neues ist vorausgewählt. Änderungen an Vorhandenem stehen mit Vorher und Nachher da und sind abgewählt.
- In abgeschlossenen Reisen, vergangenen oder gefahrenen Tagen und bei besuchten Orten ist auch Neues abgewählt.
- Was die Datei nicht nennt oder leer lässt, bleibt. Eine bestätigte neuere Einschätzung ersetzt die früheren Recherche-Quellen des Ortes.
- Alles wird in einem Schritt gespeichert oder gar nicht.

## Server

`POST /api/trips/import` mit Anmeldung. Body: `file` (Dateiinhalt), `today`, wahlweise `tripId`, `startDate`, `approved`. Ohne `approved` kommt die Vorschau, mit `approved` (Schlüssel und Stempel der Einträge) wird gespeichert. 409 heißt: Der Stand hat sich geändert, neu prüfen.
