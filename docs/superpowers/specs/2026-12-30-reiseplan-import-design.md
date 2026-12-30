# Reisen und Routen aus Claude importieren

Stand: 30.12.2026, Entwurf zur Freigabe.

## Absicht

toby will mit Claude Routen und ganze Reisen planen, zusammen mit dem Reiseblog-Agenten, und das Ergebnis über das Backend in die App übernehmen, in einem generischen Format.

## Ziele

- Ein Dateiformat `travel-guide-plan` für eine Route (ein Tag) bis zur ganzen Reise, ohne Bezug zu Land oder Reise.
- Claude kann die Datei erzeugen und vor der Übergabe prüfen.
- Die App zeigt eine Vorschau, der Server speichert das Bestätigte in einem Schritt.
- Bestehende und abgeschlossene Einträge werden nie ohne Zustimmung überschrieben (Vorgabe von toby).

## Nicht Teil

Buchungen, Budget, Personen, private Notizen, GPX-Wanderungen, fertige Straßenlinien, KI-Aufrufe aus der App, der Claude-Connector, Dienste mit Kosten.

## Vermeiden

Teilweise importierte Reisen, Koordinaten ohne Quelle, Reisedaten im öffentlichen Repository.

## Randbedingungen

Rechte durch RLS (ADR 0003), Offline-first (ADR 0004), Bestätigung (ADR 0006), Ort höchstens in einer Reise (ADR 0009), Straßenrouten rechnet die App (ADR 0011). Import braucht Netz. Die App ist noch nicht online, der Import wird bis dahin lokal getestet.

## Ansätze

| Ansatz                                                      | Dafür                                                     | Dagegen                                                |
| ----------------------------------------------------------- | --------------------------------------------------------- | ------------------------------------------------------ |
| **A: Datei, Vorschau, Server speichert (gewählt von toby)** | Zustimmung je Änderung, Rechte bleiben, alles oder nichts | Datei selbst hochladen                                 |
| B: Claude schreibt direkt in Supabase                       | kein Hochladen                                            | Zustimmung nicht erzwingbar, Vollzugriff an RLS vorbei |
| C: Import nur auf dem Gerät wie bei Orten                   | offline, wenig Code                                       | nicht im Backend, nicht in einem Schritt               |

## Format (Version 1)

```json
{
  "format": "travel-guide-plan",
  "version": 1,
  "trip": {
    "name": "Beispielreise",
    "description": null,
    "start_date": null,
    "currency": "EUR",
    "country_codes": ["XX"],
    "route_profile": "scenic"
  },
  "places": [
    {
      "ref": "p1",
      "id": null,
      "name": "Beispielort am See",
      "category": "camping",
      "location": {
        "lat": 0.0,
        "lon": 0.0,
        "source_url": "https://example.org/karte"
      },
      "country_code": "XX",
      "summary": "Kurzbeschreibung",
      "researched_at": "2026-12-30",
      "confidence": "medium",
      "sources": [
        {
          "url": "https://example.org",
          "publisher": "Betreiber",
          "retrieved_at": "2026-12-30",
          "official": true
        }
      ]
    }
  ],
  "days": [
    {
      "title": "Erste Etappe",
      "notes": null,
      "start": null,
      "stops": ["p1"],
      "end": "p1",
      "overnight": "p1",
      "rain_alternative": null,
      "route": { "profile": null, "avoid_ferries": false, "use_unpaved": false }
    }
  ]
}
```

## Regeln

- `places` sieht aus wie in der heutigen Recherche-Datei, plus `ref` als Name innerhalb der Datei. `summary` und `sources` dürfen hier fehlen (ein Startort braucht keine Recherche). Koordinaten gibt es nur mit Quelle. `id` nennt einen Ort, der schon in der Reise ist.
- Ein Ort darf je Reise nur an einem Tag Zwischenstopp sein (die Datenbank führt ihn einmal je Reise). Start, Ziel, Übernachtung und Plan B dürfen sich wiederholen.
- Je Tag höchstens 20 Stationen (Start, auch der vom Vortag, Stopps, Ziel, Übernachtung), so viele kann die Routenberechnung.
- `days` ist eine Reihenfolge ohne Datum. Der erste Tag ist `start_date`, fehlt es, fragt der Import danach. So lässt sich eine Route auch als Vorlage wiederverwenden. Eine einzelne Route ist eine Datei mit einem Tag.
- Die Datei enthält keine Straßenlinien, Kilometer oder Fahrzeiten. Die App berechnet sie aus den Stationen selbst, mit deinem Fahrzeug.
- Nicht enthalten: Buchungen, Budget, Personen, private Notizen, GPX-Wanderungen. Könnte in Version 2 dazukommen.
- Grenzen: 1 MB, 200 Orte, 100 Tage.
- Ein Ort ohne Koordinaten wird übernommen, fehlt aber in der Route. Die Vorschau sagt das.

## Import

### Bedienung

- In der Reiseliste „Reise importieren“ legt eine neue Reise an. In einer Reise gibt es „Plan importieren“ (nur Owner und Editor).
- Vor der Vorschau gleicht das Gerät offene Offline-Änderungen ab. Geht das nicht, startet der Import nicht.
- Die Vorschau braucht ein Datum für den ersten Tag der Datei. Vorausgefüllt ist `start_date` der Datei, sonst das der Zielreise; es lässt sich ändern. So landet eine Ein-Tages-Route auf jedem beliebigen Tag. Tag n ist dieses Datum plus n - 1.
- Eine neue Reise bekommt Start- und Enddatum aus diesem Datum und der Zahl der Tage. In einer bestehenden Reise ist jede Verlängerung des Zeitraums eine Änderung; wird sie abgelehnt, entfallen die Tage außerhalb, und die Vorschau sagt das.
- Ist kein Fahrzeug an der Reise gewählt, sagt die Vorschau, dass Routen bis dahin ohne Fahrzeugmaße gerechnet werden.
- Die Vorschau hat zwei Teile: „Neu“ (vorausgewählt, abwählbar) und „Änderungen“ (einzeln mit Vorher und Nachher, abgewählt).
- Nach dem Speichern holt das Gerät die Daten, die App berechnet die Routen wie gewohnt.

### Was als Änderung zählt

- Neu: neue Reise, neue Orte, Tage an Daten ohne Tag, und leere Felder in vorhandenen, nicht abgeschlossenen Einträgen.
- Änderung: jedes schon gefüllte Feld von Reise, Tag oder Ort, die Stoppliste eines Tages, die schon Stopps hat (als Ganzes), und das Verschieben eines Ortes auf einen anderen Tag. Schalter eines Tages gelten als gefüllt, sobald der Tag anderen Inhalt hat.
- Abgeschlossen (Reise mit Status abgeschlossen oder archiviert, vergangener oder gefahrener Tag, besuchter Ort): jede Änderung, auch das Füllen leerer Felder, ist abgewählt und als abgeschlossen gekennzeichnet. Das gilt auch für Neues darin.
- Was die Datei nicht nennt oder leer lässt, bleibt. Gelöscht wird nichts, mit einer Ausnahme: Wird eine neuere Recherche zu einem Ort bestätigt, ersetzt sie wie heute dessen frühere Recherche-Quellen.
- Ein vorhandener Ort behält Name und Kategorie. Geändert werden höchstens Recherche-Angaben und Quellen, fehlende Lage und fehlendes Land werden ergänzt.
- Wird ein neuer Ort abgewählt, entfällt er auch in den Tagen. Die Vorschau sagt das.
- Orte werden wie heute erkannt: über `id`, sonst gleicher Name im nahen Umkreis, nur innerhalb der Zielreise.
- Die heutige Orte-Datei folgt derselben Regel: Änderungen sind künftig abgewählt.

## Technik

- Schema und Planung sind reine Funktionen in `src/domain`: Datei und vorhandener Stand hinein, Liste von Änderungen mit stabilen Schlüsseln heraus.
- `POST /api/trips/import` mit Sitzung, Schema, Größen- und Anfragelimit. Ohne `approved` liefert er die Vorschau. Mit `approved` (Schlüssel und Versionen aus der Vorschau) rechnet er neu und speichert nur diese. Er liest und schreibt mit dem Token des Benutzers, ohne Secret Key.
- Eine Migration fügt eine Datenbankfunktion (`security invoker`) hinzu, die optional die Reise anlegt und die Änderungen über `apply_sync_operations` ausführt. Die Funktion teilt die Änderungen in Blöcke zu 500 (Grenze von `apply_sync_operations`), alles in einer Transaktion. Ist eine nicht „applied“ (Rechte, Prüfregel, neuere Version), bricht sie ab und nichts bleibt stehen. Bei Konflikt zeigt die App eine neue Vorschau.
- Dokumentation `docs/IMPORTFORMAT.md` mit Beispiel, ADR für die Abweichung vom bisherigen Import.
- Für Claude: ein Skill `trip-plan-file` (Ablauf, Format, Ablage in den Projektdateien) und `npm run plan:check <datei>`, der dasselbe Schema nutzt wie der Server. Orte recherchiert der Reiseblog-Agent nach seinen Regeln, seine Ausgabe geht in `places` über.
- Tests: Schema und Planung (Unit), Route (Anmeldung, Grenzen), Datenbank (alles oder nichts, Rechte je Rolle), ein E2E-Durchlauf.

## Eigene Festlegungen von Claude

- Version 1 gibt den vorhandenen Plan nicht an Claude aus. Claude ergänzt eine bestehende Reise ohne ihn zu kennen, die Vorschau zeigt, was sich überschneidet. Ein Export im selben Format wäre der nächste Schritt.
- Die Regeln zu Zeitraum, Stationen, Neuem in Abgeschlossenem und Ersetzen von Quellen oben.

## Dem Bauenden überlassen

Aufteilung der Komponenten, Gestaltung der Vorschau, Fehlertexte, Erkennung „gefahren“ nach ADR 0014.
