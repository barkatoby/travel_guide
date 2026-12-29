---
name: geospatial-data
description: Regeln für Koordinaten, GeoJSON, GPX, PostGIS-Abfragen, PMTiles und MapLibre in diesem Projekt. Verwenden, wenn Geodaten erfasst, umgewandelt, geprüft, gespeichert, abgefragt oder auf der Karte gezeigt werden, auch beim Bau von Kartenpaketen.
---

# Geodaten

## Grundregeln

- Bezugssystem ist WGS 84 (EPSG:4326). Andere Systeme beim Import umrechnen und die Herkunft notieren.
- Die Reihenfolge ist die häufigste Fehlerquelle:

| Kontext                                   | Reihenfolge                        |
| ----------------------------------------- | ---------------------------------- |
| GeoJSON, MapLibre, PostGIS `ST_MakePoint` | Länge, Breite (`lon, lat`)         |
| Anzeige für Menschen, viele Kartendienste | Breite, Länge (`lat, lon`)         |
| GPX                                       | benannte Attribute `lat` und `lon` |

- Im Code Objekte mit `lat` und `lon` übergeben, keine nackten Zahlenpaare. In ein Array erst an der Grenze zur Bibliothek umwandeln.
- Fünf bis sechs Nachkommastellen reichen. Mehr täuscht Genauigkeit vor.

## Koordinaten prüfen

1. `lat` liegt zwischen -90 und 90, `lon` zwischen -180 und 180. `0, 0` ist fast immer ein Fehler.
2. Der Punkt liegt im angegebenen Land und in der Region.
3. Der Punkt passt zum Ort: Ein Campingplatz liegt nicht im Wasser, ein Parkplatz an einer Straße.
4. Die Quelle ist genannt. Koordinaten aus dem Gedächtnis eines Modells sind nicht zulässig.
5. Doppelte Orte im Umkreis von etwa 100 Metern mit ähnlichem Namen melden, nicht automatisch zusammenführen.

## PostGIS

- Punkte als `geometry(Point, 4326)`, Strecken als `geometry(LineString, 4326)`, Index mit `using gist`.
- Entfernungen in Metern über `geography`. Auf `geometry` in 4326 liefert `ST_Distance` Grad.

```sql
-- Orte im Umkreis, nächster zuerst
select id, name,
       st_distance(position::geography, st_makepoint(:lon, :lat)::geography) as distance_m
from places
where st_dwithin(position::geography, st_makepoint(:lon, :lat)::geography, :radius_m)
order by distance_m
limit 50;
```

- Damit diese Abfrage einen Index nutzt, braucht es einen GiST-Index auf dem Ausdruck `(position::geography)`. Mit `explain analyze` prüfen.
- Für den Kartenausschnitt `position && st_makeenvelope(west, south, east, north, 4326)` verwenden. Ausschnitte über den 180. Längengrad in zwei Teile zerlegen.

## Karte

- Marker für viele Orte als GeoJSON-Quelle mit Clustering, nicht als einzelne HTML-Elemente.
- Kartenquellen nur über den Adapter in `src/services/maps` ansprechen.
- Lizenzhinweise bleiben auf jeder Karte sichtbar, auch offline.
- Öffentliche Kachelserver von OpenStreetMap nie für Massendownloads oder Offline-Pakete nutzen.

## Kartenpakete

1. Ausschnitt mit `pmtiles extract` aus einer selbst abgelegten Basiskarte schneiden. Jede weitere Zoomstufe verdoppelt die Größe ungefähr, deshalb die Größe je Stufe messen.
2. Mit `pmtiles show` Abdeckung und Zoomstufen prüfen, mit `pmtiles verify` den Aufbau.
3. Stil, Schriftarten und Sprites beilegen. Der Stil darf keine URL ins Internet enthalten.
4. Manifest mit Version, Abdeckung, Größe, Lizenzhinweis und SHA-256 je Datei erzeugen.
5. Im Flugmodus nach einem Neustart testen, an den Rändern und in jeder Zoomstufe.

## GPX

- Track, Route und Wegpunkte unterscheiden und die Segmente eines Tracks nicht verbinden.
- Höhenmeter aus GPS-Daten sind verrauscht. Vor dem Summieren glätten und das Verfahren nennen.
- GPX-Dateien können Zeitstempel und den Wohnort verraten. Private Tracks gehören nicht in das öffentliche Repository.
- Dateien aus fremder Quelle ohne externe XML-Entitäten einlesen und in der Größe begrenzen.
