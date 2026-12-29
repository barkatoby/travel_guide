# 0007: Online-Karte von OpenFreeMap

**Status:** angenommen, Dezember 2026

## Kontext

Auftrag 3 verlangt eine Karte mit OpenStreetMap-Daten. Ein eigenes PMTiles-Archiv braucht Speicherplatz und ein Hosting, die noch nicht entschieden sind.

## Entscheidung

Online lädt die Karte den Vektorstil von OpenFreeMap. Er ist frei nutzbar, braucht keinen Schlüssel und ist über `NEXT_PUBLIC_MAP_STYLE_URL` austauschbar. PMTiles kommt mit den Offline-Paketen in Auftrag 4.

Das ändert die bisherige Annahme, online und offline dasselbe Format zu verwenden.

## Folgen

- Die Karte funktioniert ohne laufende Kosten und ohne Konto.
- Der Dienst gibt keine Zusage zur Verfügbarkeit. Fällt er aus, bleiben Liste, Filter und Details nutzbar.
- Kacheln dieses Dienstes werden nicht für die Offline-Nutzung gesammelt.
