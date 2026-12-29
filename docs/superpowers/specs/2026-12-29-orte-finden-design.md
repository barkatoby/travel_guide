# Entwurf: Orte finden und Einschätzungen aus Reiseblogs

Stand: 29.12.2026, erste Fassung, noch nicht freigegeben.

## Absicht

Beim Planen Orte in der Nähe finden und schnell sehen, welche sich lohnen. Die Bewertung soll aus dem kommen, was andere schreiben (Portale, Reiseblogs), nicht aus einer selbst berechneten Punktzahl.

## Ziele

- In einer Reise Orte rund um einen Punkt suchen und vormerken.
- Jeder Ort hat Links, die ihn bei Portalen mit Bewertungen aufsuchen.
- Claude recherchiert vorgemerkte Orte im Projekt-Chat. Das Ergebnis wird als Datei in die App importiert, bestätigt und ist offline lesbar.

## Nicht Teil

- Bewertungen oder Sterne aus Google, Booking, GetYourGuide oder park4night in der App anzeigen oder speichern.
- Automatisches Auslesen von Portalen, deren Bedingungen das verbieten.
- Eine eigene Punktzahl.
- KI-Aufrufe aus der App (Auftrag 5) und jeder Dienst, der Geld kostet.
- Suche auf der Seite „Orte“ ohne Reise.

## Vermeiden

- Eine Einschätzung darf nie ohne Quelle und Datum erscheinen.
- Ein Camping-Treffer darf nicht wie eine Erlaubnis zum Freistehen wirken.
- Persönliche Reisedaten dürfen nicht ins öffentliche Repository.

## Randbedingungen

- Keine Kosten (Vorgabe).
- Offline-first (ADR 0004), Rechte durch RLS (ADR 0003), KI-Änderungen nur nach Bestätigung (ADR 0006).
- Orte gehören höchstens einer Reise (ADR 0009).
- Geoapify Places, kostenloser Tarif: 3000 Credits am Tag, 1 Credit je 20 Treffer, Speichern laut Produktseite erlaubt, Namensnennung Geoapify und OpenStreetMap.

## Ansätze

| Ansatz                                                      | Dafür                             | Dagegen                                                                  |
| ----------------------------------------------------------- | --------------------------------- | ------------------------------------------------------------------------ |
| A: KI-Recherche per Knopf in der App                        | ein Tipp genügt                   | braucht bezahlten API-Schlüssel                                          |
| B: A plus Google-Sterne live                                | echte Sterne                      | Abrechnungskonto mit Zahlungsmittel, nur mit Netz, nur als Google-Kasten |
| **C: Suche, Links und Recherche im Projekt-Chat (gewählt)** | kostenlos, Einschätzungen offline | Recherche läuft nicht in der App                                         |

Zunächst empfohlen war A. Mit der Vorgabe „keine Kosten“ wurde C gewählt. C zählt zum Nutzungslimit des vorhandenen Claude-Abos.

## Aufbau

### Orte finden

Im Reiter „Orte“ einer Reise gibt es „Orte in der Nähe finden“ (nur mit Netz und Bearbeitungsrecht).

- Mittelpunkt: ein Ort der Reise mit Koordinaten oder ein Treffer der vorhandenen Adresssuche.
- Umkreis: 5, 10, 25 oder 50 km.
- Genau eine Art je Suche:

| Art                    | Geoapify-Kategorie                              | Kategorie in der App |
| ---------------------- | ----------------------------------------------- | -------------------- |
| Camping und Stellplatz | `camping.camp_site,camping.caravan_site`        | `camping`            |
| Hütte                  | `accommodation.hut`                             | `accommodation`      |
| Wasserfall             | `waterway.whitewater`, nur `waterway=waterfall` | `nature`             |
| Aussichtspunkt         | `tourism.attraction.viewpoint`                  | `nature`             |
| Strand                 | `beach`                                         | `nature`             |
| Sehenswürdigkeit       | `tourism.sights`                                | `sight`              |

(Am 29.12.2026 mit dem vorhandenen Schlüssel geprüft.)

- Bis zu 60 Treffer, nach Entfernung (Luftlinie, so beschriftet). Treffer ohne Namen entfallen. Gibt es mehr, sagt die Liste das.
- Liste mit Name, Entfernung, Website falls vorhanden, Portal-Links; dazu die Treffer auf einer Karte.
- „Vormerken“ legt den Ort mit Koordinaten, Adresse, Land, Website und Öffnungszeiten an, ordnet ihn der Reise zu (Status „vorgemerkt“, Prüfstatus „ungeprüft“) und speichert als Quelle die OpenStreetMap-Seite des Objekts.
- Schon vorhandene Orte der Reise sind als solche markiert (gleiche OSM-Quelle, sonst gleicher Name im Umkreis von 100 m).
- Bei Camping steht: „Aus OpenStreetMap. Ob Übernachten erlaubt ist, vor Ort und beim Betreiber prüfen.“

Server: `GET /api/places/search` mit Sitzung, Eingabeprüfung und Limit wie die Adresssuche; Schlüssel `GEOAPIFY_API_KEY` bleibt auf dem Server.

### Portal-Links

Am Treffer und in den Ortsdetails, als gewöhnliche Links in neuem Tab, gebaut nur aus Name und Koordinaten:

- Google Maps: bei jedem Ort
- Booking: bei `camping` und `accommodation`
- GetYourGuide: bei `sight`, `nature`, `activity`

park4night erhält keinen automatischen Link (seine Bedingungen verlangen dafür eine Erlaubnis).

### Recherche im Chat

Die Blogs wertet ein Recherche-Agent aus, den ein eigener Auftrag baut (Camping, Offroad, Freistehen und Wandern in Norwegen und Schweden). Die App setzt keine Region voraus und kennt nur das Dateiformat. Der Agent kann vorhandene Orte bewerten und neue vorschlagen.

1. Optional in der Reise „Für Recherche exportieren“: ID, Name, Kategorie, Koordinaten und Land der gewählten Orte. Keine Notizen, Reisedaten oder Namen von Personen.
2. Die Datei wird im Projekt-Chat hochgeladen. Zurück kommt eine Ergebnisdatei. Beide werden nicht committet.
3. In der Reise „Recherche importieren“: Vorschau je Ort, neu oder geändert gekennzeichnet, einzeln abwählbar, dann bestätigen.

#### Dateiformat (Version 1)

UTF-8-JSON, höchstens 1 MB und 200 Orte. Der Export hat `"format": "travel-guide-research-request"` und je Ort nur `id`, `name`, `category`, `location`, `country_code`. Das Ergebnis:

```json
{
  "format": "travel-guide-research",
  "version": 1,
  "places": [
    {
      "id": null,
      "name": "Beispielort",
      "category": "camping",
      "location": {
        "lat": 0.0,
        "lon": 0.0,
        "source_url": "https://example.org/karte"
      },
      "country_code": "NO",
      "summary": "In eigenen Worten.",
      "researched_at": "2027-01-15",
      "sources": [
        {
          "url": "https://example.org/bericht",
          "publisher": "Beispielblog",
          "retrieved_at": "2027-01-15",
          "official": false
        }
      ]
    }
  ]
}
```

| Feld            | Regel                                                                                                                                                                            |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`            | ID aus dem Export, sonst `null` (neuer Ort)                                                                                                                                      |
| `name`          | 1 bis 300 Zeichen                                                                                                                                                                |
| `category`      | `sight`, `nature`, `accommodation`, `camping`, `activity`, `food`, `supply`, `transport`, `other`                                                                                |
| `location`      | Objekt oder `null`; `source_url` belegt die Koordinaten, nie aus dem Gedächtnis                                                                                                  |
| `country_code`  | ISO 3166-1 alpha-2 oder `null`                                                                                                                                                   |
| `summary`       | 1 bis 1500 Zeichen, reiner Text. Was lohnt sich, was stört, bei Freistehen und Offroad die Rechtslage. Keine Noten oder Sterne aus Google, Booking, GetYourGuide oder park4night |
| `researched_at` | `JJJJ-MM-TT`                                                                                                                                                                     |
| `confidence`    | optional: `high`, `medium`, `low` (wie im Skill `travel-research`)                                                                                                               |
| `sources`       | 1 bis 10; `url` mit `http(s)`, `publisher` bis 200 Zeichen, `retrieved_at`, `official`                                                                                           |

Ein Ort, zu dem nichts Belastbares zu finden ist, kommt nicht in die Ergebnisdatei.

#### Regeln beim Import

- Das Format wird streng geprüft, ein fehlerhafter Eintrag wird mit Grund genannt und übersprungen. Unbekannte Zusatzfelder werden ignoriert.
- Mit `id` werden nur Einschätzung, Datum, Verlässlichkeit und Quellen geändert, nur bei Orten dieser Reise. Unbekannte IDs werden übersprungen. Name, Lage und Kategorie bleiben.
- Ohne `id` entsteht ein neuer Ort (vorgemerkt), außer die Reise hat schon denselben: gleicher Name im Umkreis von 100 m, oder, wenn einem von beiden die Lage fehlt, gleicher Name (Groß- und Kleinschreibung egal).
- Quellen der Recherche sind gekennzeichnet (`supported_fields` enthält `research_summary`). Ein erneuter Import ersetzt Einschätzung und genau diese Quellen; OpenStreetMap- und von Hand eingetragene Quellen bleiben. Der Prüfstatus wird „recherchiert“; „verifiziert“ bleibt.

### Daten

Neue Migration: `places.research_summary text` (höchstens 1500 Zeichen) und `places.researched_at date`. Beide gehen durch Abgleich und Kopie eines Ortes. `confidence` nutzt die vorhandene Spalte (80, 50, 20). In den Ortsdetails steht die Einschätzung unter „Einschätzung aus dem Netz“ mit Datum, Verlässlichkeit und nur den Quellen der Recherche. „Einschätzung entfernen“ löscht Text, Datum, Verlässlichkeit und diese Quellen.

## Offen für den Bau

- Aufteilung der Komponenten, Kartendarstellung der Treffer, genaue Adressformate der Portal-Links (vor dem Bau prüfen).
- ADR zur Abweichung vom Lastenheft 4.1 (Recherche vorerst nicht in der App).
