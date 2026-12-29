---
name: route-planning
description: Plant und vergleicht Tagesetappen und Fahrtrouten mit Strecke, Fahrzeit, Stopps, Pausen und Alternativen. Verwenden, wenn eine Reiseroute entworfen, eine Etappe aufgeteilt oder zusammengelegt, die Reihenfolge von Zielen optimiert oder ein Tagesplan auf zeitliche Konflikte geprüft werden soll.
---

# Routenplanung

Ein guter Tagesplan ist fahrbar, lässt Zeit an den Zielen und hält eine Verzögerung aus.

## Ablauf

1. **Vorgaben sammeln:** Start, Ziel, feste Termine, Fahrzeug mit Maßen, höchste tägliche Fahrzeit, Interessen. Ist die höchste Fahrzeit unbekannt, nachfragen.
2. **Ziele gruppieren:** Nahe beieinanderliegende Orte einem Tag zuordnen, danach die Reihenfolge festlegen. Feste Termine und Fähren zuerst setzen.
3. **Strecke berechnen:** Distanz und Zeit von einem Routingdienst holen und den Dienst nennen. Steht keiner zur Verfügung, das sagen. Luftlinie nie als Fahrstrecke ausgeben.
4. **Realistisch rechnen:** Fahrzeit des Dienstes, Pausen, Wartezeit und Überfahrt bei Fähren sowie Aufenthalte getrennt ausweisen. Zuschläge für große Fahrzeuge oder Bergstraßen als Annahme kennzeichnen.
5. **Hindernisse prüfen:** Saisonale Sperrungen, Baustellen, Maut, Umweltzonen, Höhen-, Breiten- und Gewichtsgrenzen, letzte Fähre, Tankmöglichkeiten auf langen Abschnitten.
6. **Alternative nennen,** mindestens bei Etappen, die von Wetter, Fähre oder Passöffnung abhängen.

## Datenformat je Etappe

```json
{
  "date": "JJJJ-MM-TT",
  "title": "string",
  "start": { "name": "string", "lat": 0.0, "lon": 0.0 },
  "end": { "name": "string", "lat": 0.0, "lon": 0.0 },
  "stops": [
    { "name": "string", "order": 1, "stay_minutes": 60, "fixed_time": null }
  ],
  "distance_m": 0,
  "driving_s": 0,
  "waiting_s": 0,
  "breaks_s": 0,
  "routing_source": "Dienst und Abrufdatum",
  "constraints": [{ "text": "string", "source_url": "https://..." }],
  "assumptions": ["string"],
  "alternative": { "title": "string", "reason": "string" }
}
```

Fehlen berechnete Werte, sind `distance_m` und `driving_s` `null`.

## Vergleich von Routen

Eine Tabelle mit Strecke, Fahrzeit, Kosten (Maut, Fähre), Risiken und dem, was man unterwegs sieht. Danach eine Empfehlung mit Begründung. Alle Varianten mit demselben Dienst und derselben Abfahrtszeit berechnen.

## Prüfung vor der Ausgabe

- [ ] Das Ziel eines Tages ist der Start des nächsten.
- [ ] Fahrzeit, Pausen, Wartezeit und Aufenthalte passen zusammen in den Tag, bei Aktivitäten im Freien auch in das Tageslicht.
- [ ] Kein Tag überschreitet die vereinbarte Fahrzeit, ohne dass es dabeisteht.
- [ ] Ankunft liegt vor dem Ende der Anreisezeit der Unterkunft und innerhalb der Öffnungszeiten der Stopps.
- [ ] Zeitzonenwechsel und Grenzübertritte sind berücksichtigt.
- [ ] Bestehende Tage werden nur als Vorschlag geändert, mit Vorher und Nachher.
