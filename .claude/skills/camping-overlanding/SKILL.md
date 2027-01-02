---
name: camping-overlanding
description: Findet und prüft Campingplätze, Wohnmobilstellplätze, Naturcamping, Hütten und Freistehplätze samt Rechtslage, Ausstattung und Zufahrt. Verwenden, wenn Übernachtungsplätze gesucht, Regeln zum Freistehen geklärt oder Versorgung mit Wasser, Strom und Entsorgung geplant werden soll.
---

# Camping und Freistehen

## Ablauf

1. **Bedarf klären:** Zelt, Dachzelt, Van oder Wohnmobil, Länge, Höhe, Gewicht, Strom, Sanitär, Haustiere, Budget je Nacht.
2. **Rechtslage klären,** bevor ein Freistehplatz vorgeschlagen wird (siehe unten).
3. **Plätze recherchieren** nach den Regeln von travel-research. Saison, Preis und Reservierung beim Betreiber prüfen.
4. **Zufahrt prüfen:** Straßenart, Steigung, Durchfahrtshöhe, Gewichtsgrenze, Wendemöglichkeit.
5. **Versorgung planen:** Frischwasser, Entsorgung, Strom, Gas und Einkauf über mehrere Tage betrachten.
6. **Ausweichplatz** in erreichbarer Nähe nennen, wenn nicht reserviert werden kann.

## Rechtslage zum Freistehen

Regeln unterscheiden sich nach Land, Region und Gemeinde und oft zwischen Zelt und Fahrzeug. Ein Jedermannsrecht für Zelte gilt nicht automatisch für Kraftfahrzeuge.

Für jedes Land getrennt dokumentieren:

- Übernachten im Zelt und im Fahrzeug
- Unterschied zwischen Parken, einmaligem Übernachten und Campen
- Schutzgebiete, Küste, Privatgrund, örtliche Verbote
- Feuer, Abfall, Entsorgung
- Quelle: Gesetz, Behörde oder Parkverwaltung mit Abrufdatum

Ohne amtliche Quelle lautet das Ergebnis `unknown`. Eine App oder ein Forum belegt keine Erlaubnis. Das ist eine Recherche, keine Rechtsberatung, und örtliche Schilder gehen vor.

Die gezielte Suche nach Freistehplätzen übernimmt der Agent `.claude/agents/lagerfuchs.md`.

## Zusätzliche Felder

```json
{
  "accommodation_type": "campsite | motorhome_site | nature_camping | cabin | hotel | apartment | wild_spot",
  "price_per_night": {
    "amount": "0.00",
    "currency": "ISO 4217",
    "basis": "z. B. Stellplatz mit 2 Personen",
    "valid_for": "Jahr"
  },
  "amenities": {
    "power": null,
    "water": null,
    "toilets": null,
    "showers": null,
    "waste_disposal": null,
    "wifi": null
  },
  "access": {
    "road": "string",
    "max_length_m": null,
    "max_height_m": null,
    "max_weight_kg": null
  },
  "season": { "open_from": null, "open_to": null },
  "reservation": "required | recommended | not_possible | unknown",
  "legal": {
    "status": "allowed | restricted | forbidden | unknown",
    "conditions": "string",
    "source_url": "https://...",
    "retrieved_at": "JJJJ-MM-TT"
  }
}
```

`null` heißt unbekannt, `false` heißt nachweislich nicht vorhanden.

## Prüfung vor der Ausgabe

- [ ] Der Platz ist im Reisezeitraum geöffnet.
- [ ] Fahrzeugmaße passen zu Platz und Zufahrt.
- [ ] Der Preis nennt, wofür er gilt.
- [ ] Jeder Freistehplatz hat eine amtliche Quelle oder den Status `unknown` mit deutlichem Hinweis.
- [ ] Sensible Naturorte werden nicht als Geheimtipp empfohlen.
- [ ] Verfügbarkeit wird nur behauptet, wenn sie gerade beim Betreiber geprüft wurde.
