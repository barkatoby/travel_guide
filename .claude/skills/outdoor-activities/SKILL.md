---
name: outdoor-activities
description: Recherchiert und bewertet Wanderungen, Bergtouren, Kajak, Canyoning, Reiten, Radfahren, Angeln, Whale Watching und Naturbeobachtung mit Schwierigkeit, Dauer, Saison und Sicherheit. Verwenden, wenn eine Aktivität im Freien vorgeschlagen, geprüft oder in einen Reisetag eingeplant werden soll.
---

# Aktivitäten im Freien

Hier können falsche Angaben jemanden in Gefahr bringen. Sicherheitsrelevantes braucht eine zuständige Quelle, sonst gilt es als unbekannt.

## Ablauf

1. **Gruppe einschätzen:** Erfahrung, Kondition, Ausrüstung, Kinder, Höhenangst. Bei anspruchsvollen Touren immer nachfragen.
2. **Tour recherchieren** nach den Regeln und im Grundformat von travel-research. Verlauf, Schwierigkeit und Zustand aus Quellen des Wegehalters, Alpenvereins oder Parks nehmen.
3. **Zeit berechnen** (siehe unten) und mit der Angabe der Quelle vergleichen.
4. **Saison und Bedingungen prüfen:** Schnee, Wasserstand, Gezeiten, Brut- und Schonzeiten, Jagd, Tageslicht.
5. **Regeln klären:** Genehmigung, Angelschein, Führungspflicht, Betretungsrecht, Drohnenverbot. Regeln gelten je Land oder Schutzgebiet.
6. **Umkehrpunkt und Ausweichtour** nennen.

## Gehzeit für Wanderungen

Verbreitete Näherung nach DIN 33466, ohne Pausen:

- Aufstieg: 300 Höhenmeter je Stunde. Abstieg: 500 Höhenmeter je Stunde. Beide Zeiten addieren.
- Strecke: 4 km je Stunde.
- Den kleineren der beiden Werte halbieren und zum größeren addieren.

Beispiel: 12 km, 600 m Aufstieg, 600 m Abstieg. Höhe 2,0 h + 1,2 h = 3,2 h. Strecke 3,0 h. Ergebnis 3,2 h + 1,5 h = 4,7 h ohne Pausen.

Sind Auf- und Abstieg verschieden lang, beide Abschnitte einzeln mit ihrer Strecke berechnen und addieren. So rechnet auch der [Deutsche Alpenverein](https://www.alpenverein.de/artikel/tourenplanung-so-planst-du-deine-bergwanderung_33b4c02b-bb81-492e-be09-8213b2d00649).

Die Formel gilt nicht für Klettersteige, wegloses Gelände, Schnee oder Gletscher.

## Zusätzliche Felder

```json
{
  "activity_type": "hiking",
  "distance_m": 0,
  "ascent_m": 0,
  "descent_m": 0,
  "duration_s": 0,
  "duration_source": "Quelle oder DIN-Näherung",
  "difficulty": {
    "value": "T2",
    "scale": "SAC-Wanderskala",
    "source_url": "https://..."
  },
  "start": { "lat": 0.0, "lon": 0.0 },
  "end": { "lat": 0.0, "lon": 0.0 },
  "route_shape": "loop | out_and_back | point_to_point",
  "gpx_url": null,
  "season": "string oder null",
  "hazards": ["string"],
  "permits": [{ "text": "string", "source_url": "https://..." }],
  "guide_required": "yes | no | unknown"
}
```

Schwierigkeit immer mit Skala angeben. Skalen verschiedener Länder nicht stillschweigend ineinander umrechnen. Gibt es keine offizielle Einstufung, den Weg beschreiben und `difficulty` auf `null` setzen.

## Prüfung vor der Ausgabe

- [ ] Aufstieg und Abstieg sind getrennt, und bei Rundtouren etwa gleich.
- [ ] Distanz gilt für die ganze Tour, nicht nur für den Hinweg.
- [ ] Rückweg oder Rücktransport ist bei Streckentouren geklärt.
- [ ] Tour samt Pausen passt in das Tageslicht am Reisedatum.
- [ ] Gefahren, Notrufnummer des Landes und möglicher fehlender Mobilfunk sind genannt.
- [ ] Der Hinweis fehlt nicht, dass Wetter und Wegzustand am Tag selbst zu prüfen sind.
- [ ] Eine GPX-Datei stammt aus einer Quelle mit erlaubter Nutzung und passt zu Start und Distanz.
