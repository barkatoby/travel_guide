# 0004: Lokale Datenbank als Quelle der Oberfläche

**Status:** umgesetzt in Auftrag 4, Dezember 2026

## Kontext

Reisen sollen im Funkloch lesbar und änderbar sein. Seiten, die der Server mit Daten rendert, sind offline nicht verfügbar.

## Entscheidung

- Ansichten mit Reisedaten sind Client Components und lesen über Repositories. Ab Auftrag 4 kommen die Daten immer aus Dexie, auch online. So gibt es nur einen Lesepfad.
- Änderungen werden lokal gespeichert und in dieselbe Transaktion wie ein Eintrag in der Warteschlange geschrieben.
- Der Server erkennt Konflikte über die Basisversion. Haben beide Seiten verschiedene Felder geändert, werden die Änderungen zusammengeführt. Bei demselben Feld entscheidet der Benutzer. Nichts wird stillschweigend überschrieben.
- Die Synchronisation startet beim Öffnen, beim Zurückkehren in die App, bei neuer Verbindung und auf Knopfdruck. Die App verlässt sich nicht auf Hintergrund-Synchronisation, weil nicht alle Zielbrowser sie anbieten.
- Der Service Worker speichert die App-Hülle, keine Reisedaten. Auftrag 4 nennt Workbox. Serwist ist daraus hervorgegangen und bietet eine Anbindung an Turbopack (`@serwist/turbopack`). Der Versuch in Auftrag 4 ist gelungen, deshalb Serwist statt Workbox.
- Die App öffnet lokale Daten auch mit abgelaufener Sitzung. Synchronisiert wird erst nach erneuter Anmeldung.

## Folgen

Reiseseiten profitieren kaum vom Rendern auf dem Server. Für eine private App ohne Suchmaschinen ist das vertretbar. Ein Aufruf wie `/reisen/<id>` muss offline auf die gespeicherte App-Hülle führen und wird mit einem Neustart im Flugmodus getestet.
