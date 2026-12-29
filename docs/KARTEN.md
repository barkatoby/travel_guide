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

`src/services/maps/provider.ts` ist die einzige Stelle, die den Anbieter kennt. `NEXT_PUBLIC_MAP_STYLE_URL` setzt einen anderen MapLibre-Stil. Die darin verwendete Schrift für Zahlen an gebündelten Punkten steht als `labelFont` im Adapter.

## Offline-Karten

Ohne Netz zeigt die Karte gespeicherte Kacheln der [Protomaps-Weltkarte](https://source.coop/protomaps/openstreetmap) (OpenStreetMap, ODbL; Nennung dauerhaft auf der Karte) mit eigenem Stil ([ADR 0010](adr/0010-offline-kacheln.md)). `NEXT_PUBLIC_MAP_ARCHIVE_URL` setzt eine andere PMTiles-Datei. Schriften (SIL Open Font License) und Sprites liegen in `public/basemap`.

| Karte      | Grob                   | Fein                  |
| ---------- | ---------------------- | --------------------- |
| Reiseroute | 100 km, Zoom 0 bis 11  | 10 km, Zoom 12 bis 14 |
| Umgebung   | 600 km, Zoom 0 bis 10  | 10 km, Zoom 11 bis 14 |
| Ausschnitt | gewählt, Zoom 0 bis 11 | keine                 |

Die Quelle erfährt beim Laden die IP-Adresse und die angeforderten Kacheln, also ungefähr das Reisegebiet. Schon die Größenangabe braucht etwas Datenvolumen (gemessen: 1,8 MB für eine Route mit 14 Stationen), weil dafür das Inhaltsverzeichnis der Weltkarte gelesen wird.

## Technik

- MapLibre läuft nur im Browser und wird erst auf der Kartenseite geladen.
- Sein Web Worker wird vor `dev` und `build` nach `public/maplibre/` kopiert und von der App selbst ausgeliefert.
- Orte werden als GeoJSON-Ebene gezeichnet und bei niedrigen Zoomstufen gebündelt.
- Tage ohne passende Straßenroute erscheinen als gerade Linie zwischen den Stationen (siehe unten).
- Die Suche auf der Karte wirkt auf gespeicherte Orte (Text, Kategorie, Umkreis). Adressen sucht das Ortsformular.
- Der Standort wird erst auf Knopfdruck erfragt, bleibt auf dem Gerät und wird nicht gespeichert.

## Tests

Die Browsertests ersetzen den Kartenstil durch eine leere Fläche. Sie prüfen die eigenen Ebenen, nicht das Kartenbild des Anbieters. Das echte Kartenbild wurde am 29.12.2026 einmal von Hand in Chromium geprüft.

## Straßenrouten und Adresssuche

Entscheidung: [ADR 0011](adr/0011-routing-und-adresssuche.md).

- Berechnet wird je Reisetag, sobald jemand mit Schreibrecht die Reise online öffnet. Eine Route gilt nur, solange Stationen, Schalter und Fahrzeugmaße zu `routes.input_key` passen; sonst erscheint wieder die Luftlinie.
- Fahrzeuge stehen in den Einstellungen. Gerechnet wird mit Höhe plus Dachaufbau (oder Anhängerhöhe) plus 10 cm Reserve.
- Die Adresssuche braucht `GEOAPIFY_API_KEY` in der Server-Umgebung. Ohne ihn meldet die Suche, dass sie nicht erreichbar ist. Routen brauchen keinen Schlüssel.
