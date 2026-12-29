# 0010: Offline-Karten als einzelne Kacheln in IndexedDB

**Status:** vorgeschlagen, Dezember 2026. Ersetzt [ADR 0005](0005-offline-karten.md).

## Kontext

Offline-Karten sollen entlang der Route wenig Speicher belegen, sich bei geänderter Route ergänzen und weder Kosten noch ein neues Konto verursachen. Fertige Pakete je Region (ADR 0005, Lastenheft 5.4) speichern Überschneidungen doppelt und brauchen einen Dienst, der sie zuschneidet und ablegt.

## Entscheidung

- Die App liest die Kacheln selbst per Bereichsabfrage aus der Protomaps-Weltkarte im öffentlichen Speicher von Source Cooperative (`NEXT_PUBLIC_MAP_ARCHIVE_URL` tauscht die Quelle).
- Sie liegen komprimiert in IndexedDB, je Kachel mit dem Stand der Quelle. Eine Karte ist eine Liste von Kacheln; beim Löschen bleiben gemeinsam genutzte.
- Zwei Detailstufen: grob im weiten Umkreis, fein im Streifen von 10 km. Der Stil legt drei Quellen übereinander, sodass außerhalb des Streifens die gröbere Kachel vergrößert erscheint.
- Statt einer Prüfsumme je Paket prüft die App jede Kachel auf vollständige Länge, unveränderte Quelldatei (ETag) und lesbares Entpacken.
- Stil, Sprites und Schriften (lateinisch, griechisch, kyrillisch) liefert die App selbst aus.
- Geladen wird nur nach Bestätigung mit Größenangabe: Safari auf dem iPhone verrät die Art der Verbindung nicht.

## Folgen

- Die Tabelle `offline_packages` bleibt ungenutzt.
- Source Cooperative rät davon ab, seine Dateien direkt einzubinden, und sichert nichts zu. Fällt die Quelle weg, bleiben geladene Karten nutzbar; Ersatz wäre ein eigener Ausschnitt, etwa bei Cloudflare R2.
- Andere Schriften, etwa chinesische oder arabische, zeigt die Offline-Karte nicht aus eigenen Dateien.

## Quellen

- [Source Cooperative: Protomaps](https://source.coop/protomaps/openstreetmap)
- [PMTiles](https://docs.protomaps.com/pmtiles/)
- [WebKit: Updates to Storage Policy](https://webkit.org/blog/14403/updates-to-storage-policy/)
