# Karten

## Quellen und Lizenzen

| Bestandteil         | Quelle                                                 | Bedingungen                                                                                                                                                                                       |
| ------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Kartenbild (online) | [OpenFreeMap](https://openfreemap.org), Stil „liberty“ | Ohne Konto und Schlüssel nutzbar, ohne jede Zusage zu Verfügbarkeit, kann jederzeit eingestellt werden ([Nutzungsbedingungen](https://openfreemap.org/tos/)). Offline-Downloads sind eng begrenzt |
| Geodaten            | OpenStreetMap                                          | [ODbL](https://www.openstreetmap.org/copyright), Nennung ist Pflicht                                                                                                                              |
| Kartenschema        | OpenMapTiles                                           | Nennung ist Pflicht                                                                                                                                                                               |
| Kartenbibliothek    | [MapLibre GL JS](https://maplibre.org)                 | BSD 3-Clause                                                                                                                                                                                      |

Zuschaltbar ist ein Regenradar von RainViewer ([ADR 0008](adr/0008-wetter-und-regenradar.md)).

Die Nennungen liefert der Stil mit; die Karte zeigt sie dauerhaft an und darf sie nicht ausblenden. Die öffentlichen Kachelserver von openstreetmap.org werden nicht verwendet.

Der Kartenanbieter erfährt beim Laden die IP-Adresse des Geräts und den betrachteten Ausschnitt. Orte, Notizen und Reisen werden ihm nicht geschickt.

## Anbieter wechseln

`src/services/maps/provider.ts` ist die einzige Stelle, die den Anbieter kennt. `NEXT_PUBLIC_MAP_STYLE_URL` setzt einen anderen MapLibre-Stil. Die darin verwendete Schrift für Zahlen an gebündelten Punkten steht als `labelFont` im Adapter. Die Offline-Pakete aus Auftrag 4 folgen [ADR 0005](adr/0005-offline-karten.md).

## Technik

- MapLibre läuft nur im Browser und wird erst auf der Kartenseite geladen.
- Sein Web Worker wird vor `dev` und `build` nach `public/maplibre/` kopiert und von der App selbst ausgeliefert.
- Orte werden als GeoJSON-Ebene gezeichnet und bei niedrigen Zoomstufen gebündelt.
- „Tagesetappen“ sind gerade Linien zwischen den Stationen eines Tages. Straßenrouten brauchen einen Routing-Dienst, der noch nicht gewählt ist. Gespeicherte Routen aus der Tabelle `routes` werden gezeichnet, die App legt noch keine an.
- Die Suche wirkt auf gespeicherte Orte (Text, Kategorie, Umkreis). Eine Adresssuche braucht einen Geocoding-Dienst, der noch nicht gewählt ist.
- Der Standort wird erst auf Knopfdruck erfragt, bleibt auf dem Gerät und wird nicht gespeichert.

## Tests

Die Browsertests ersetzen den Kartenstil durch eine leere Fläche. Sie prüfen die eigenen Ebenen, nicht das Kartenbild des Anbieters. Das echte Kartenbild wurde am 29.12.2026 einmal von Hand in Chromium geprüft.
