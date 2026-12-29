# 0005: Kartenpakete als Dateien im OPFS

**Status:** ersetzt durch [ADR 0010](0010-offline-kacheln.md), Dezember 2026

## Kontext

Karten sollen nach dem Download ohne Internet funktionieren, auch nach einem Neustart. Öffentliche Kachelserver von OpenStreetMap dürfen dafür nicht massenhaft abgefragt werden.

## Entscheidung

- Regionen werden mit `pmtiles extract` aus den Protomaps-Basiskarten geschnitten, selbst gehostet und mit Versionsnummer angeboten. Protomaps rät davon ab, seine Dateien direkt einzubinden.
- Ein Paket besteht aus dem PMTiles-Archiv, Kartenstil, Schriftarten, Sprites und einem Manifest mit Abdeckung, Größe und SHA-256 je Datei.
- Pakete liegen im Origin Private File System. Die Bibliothek `pmtiles` liest sie über ihre `FileSource`, die nur die benötigten Abschnitte lädt. Schriftarten und Sprites liefert die App ebenfalls aus dem Paket.
- Ein Download gilt erst nach bestandener Prüfsumme als installiert. Eine alte Version wird erst danach gelöscht.
- Die Karte zeigt die Lizenzhinweise dauerhaft. Die Protomaps-Karten sind ein „Produced Work“ unter der ODbL und verlangen die Nennung von OpenStreetMap.

## Grenzen der Plattform

- `createWritable` gibt es in Safari erst ab Version 26. Für ältere iPhones schreibt ein Worker über `createSyncAccessHandle`, oder sie werden ausgeschlossen. Das entscheidet Auftrag 4.
- WebKit erlaubt seit iOS 17 einer Herkunft bis zu 60 % des Speichers, auch als App auf dem Home-Bildschirm. Es kann aber alle Daten einer Herkunft auf einmal löschen, etwa bei Platzmangel oder langer Nichtnutzung.
- Die App bittet um dauerhaften Speicher (`navigator.storage.persist()`), prüft beim Start, ob die Pakete noch da sind, und empfiehlt die Installation auf dem Home-Bildschirm.

## Quellen

- [Protomaps: Basemap Downloads](https://docs.protomaps.com/basemaps/downloads)
- [WebKit: Updates to Storage Policy](https://webkit.org/blog/14403/updates-to-storage-policy/)
- [Can I use: createWritable](https://caniuse.com/mdn-api_filesystemfilehandle_createwritable)
