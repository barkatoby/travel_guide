# Offline-Karten entlang der Route: Entwurf

**Status:** freigegeben am 29.12.2026 und umgesetzt.
**Stand:** 29.12.2026

## Ziel

Unterwegs ist die Karte entlang der geplanten Reise auch ohne Netz da, ohne dass man selbst Ausschnitte zusammensuchen muss, und sie belegt auf dem iPhone möglichst wenig Speicher. Laufende Kosten und neue Konten soll es nicht geben.

## Anforderungen

1. Abgedeckt wird nur der Bereich im Umkreis von 100 km um jeden Punkt der geplanten Route.
2. Ist keine Route geplant, gilt ein Umkreis von 600 km um den aktuellen Standort.
3. Geladen wird nie ohne Zustimmung: Die App fragt in der Oberfläche und nennt die Größe in MB. Das ersetzt das gewünschte automatische Laden im WLAN und die Push-Nachricht, weil Safari auf dem iPhone die Art der Verbindung nicht verrät.
4. Geladene Karten werden nie automatisch gelöscht.
5. In den Einstellungen lassen sich einzelne Karten löschen.
6. Vor Reisebeginn lässt sich die Karte für die ganze bisher geplante Route auf einmal laden, wahlweise auch für eine ganze Region.

## Nicht Teil davon

- Navigation, Routenberechnung, Adresssuche, Höhenlinien.
- Push-Nachrichten und eine native App.
- Laden im Hintergrund: Geladen wird nur, solange die App offen ist.
- Eine Änderung der Online-Karte. Mit Netz bleibt OpenFreeMap wie heute.

## Betrachtete Wege

| Weg         | Beschreibung                                                                    | Größe für die Beispielroute | Bewertung                                                                         |
| ----------- | ------------------------------------------------------------------------------- | --------------------------- | --------------------------------------------------------------------------------- |
| 1 (gewählt) | Einzelne Kacheln in zwei Detailstufen, nur Fehlendes laden                      | rund 240 MB                 | wenig Speicher, nichts doppelt, Änderungen der Route kosten nur das Neue          |
| 2           | Fertige PMTiles-Pakete je Region ([ADR 0005](../../adr/0005-offline-karten.md)) | rund 850 MB                 | Überschneidungen doppelt, braucht einen Dienst, der Pakete zuschneidet und ablegt |
| 3           | Nur grobe Karte                                                                 | rund 120 MB                 | kleine Wege und Wanderpfade fehlen                                                |

Gewählt wurde Weg 1, ohne Kosten.

## Abdeckung und Detail

„Zoom“ ist die Detailstufe der Kacheln: Je höher, desto feiner und größer.

| Fall           | Grob                                  | Fein                                  |
| -------------- | ------------------------------------- | ------------------------------------- |
| Geplante Route | 100 km Umkreis, Zoom 0 bis 11         | 10 km Umkreis, Zoom 12 bis 14         |
| Keine Route    | 600 km um den Standort, Zoom 0 bis 10 | 10 km um den Standort, Zoom 11 bis 14 |

Gemessen am 29.12.2026 mit `pmtiles extract --dry-run` auf der Protomaps-Basiskarte v4, Route mit rund 1.170 km Luftlinie: grob 120 MB, fein 121 MB; ohne Route 152 MB und 9 MB. Dicht besiedelte Gegenden brauchen mehr.

Beim Hineinzoomen außerhalb des feinen Streifens zeigt die Karte die grobe Kachel vergrößert, nie eine leere Fläche.

## Was die geplante Route ist

Je Reise: die Stationen der Reisetage in ihrer Reihenfolge (Start, Tagesstationen, Ziel, Übernachtung), mit geraden Linien verbunden, auch von einem Tag zum nächsten, dazu gespeicherte Routen der Art „geplant“, etwa aus einer GPX-Datei. Orte ohne Koordinaten und Orte ohne Reisetag zählen nicht. Eine Route ist geplant, sobald eine laufende oder künftige Reise mindestens eine Station mit Koordinaten hat.

**Lange Strecken** werden standardmäßig mitgeladen, auch lange Fahrtage. Liegen zwei aufeinanderfolgende Stationen ohne gespeicherte Route mehr als 300 km Luftlinie auseinander, nennt die Rückfrage die Strecke mit ihrer Größe, und man kann sie abwählen, etwa bei einem Flug. Dann werden nur ihre beiden Enden abgedeckt. Die Wahl merkt sich die Karte.

Die App berechnet noch keine Straßenrouten. Eine Straße, die weit von der geraden Linie abbiegt, kann deshalb aus dem feinen Streifen herausfallen. Eine GPX-Datei oder eine Zwischenstation behebt das.

## Bedienung

**Rückfrage beim Öffnen.** Fehlen für eine Reise, die in höchstens 14 Tagen beginnt oder läuft, Kacheln, erscheint ein Hinweis: „Karte für _Reise_: 180 MB laden? Am besten im WLAN.“ mit „Laden“ und „Später“. „Später“ gilt bis zum nächsten Tag oder bis sich die Route ändert. Unter 1 MB fragt die App nicht.

**Ohne Route.** Die App bietet von sich aus „Umgebung laden“ an; in den Einstellungen steht der Knopf immer, auch wenn eine Reise geplant ist. Erst dabei wird der Standort erfragt, danach stehen Größe und Bestätigung da. Sie fragt erneut, wenn man sich mehr als 100 km vom Mittelpunkt der letzten Umgebungskarte entfernt hat und die App den Standort schon lesen darf.

**Einstellungen, Abschnitt „Offline-Karten“.**

- Liste der Karten (je Reise, je Umgebung, je Region) mit Größe, Ladedatum und Stand der Kartendaten.
- Jede Karte: aktualisieren, löschen. Die Karte einer Reise wächst nur: Ändert sich die Route, kommen Kacheln dazu, keine fallen weg. „Aktualisieren“ berechnet den Bereich aus der heutigen Route neu, lädt Fehlendes und erneuert vorhandene Kacheln, wenn die Quelle neuere Daten hat. Wer Platz braucht, löscht die Karte und lädt sie neu. Beim Löschen bleiben Kacheln, die eine andere Karte braucht.
- „Karte für die ganze Route laden“, jederzeit, auch lange vor der Reise.
- „Region laden“: Man stellt auf der Karte einen Ausschnitt ein und lädt ihn in der groben Stufe (Zoom 0 bis 11). Vorher steht die Größe da.
- Belegter Speicher insgesamt.

**Laden.** Fortschritt in MB, abbrechbar. Nach einer Unterbrechung geht es bei den fehlenden Kacheln weiter. Eine Karte gilt erst als vollständig, wenn alle ihre Kacheln gespeichert sind.

## Technik

- **Datenvolumen:** Schon die Größenangabe liest Teile des Inhaltsverzeichnisses, also wenige MB.
- **Quelle:** die Protomaps-Weltkarte als eine PMTiles-Datei im öffentlichen Speicher von [Source Cooperative](https://source.coop/protomaps/openstreetmap). Die App liest daraus per Bereichsabfrage nur die benötigten Kacheln. Kein Konto, keine Kosten. Die Adresse ist über eine Umgebungsvariable austauschbar.
- **Speicher:** Kacheln komprimiert in IndexedDB (Dexie), Schlüssel Zoom, x, y. Je Karte wird festgehalten, welche Kacheln sie braucht. Die App bittet um dauerhaften Speicher.
- **Anzeige:** Ohne Netz liefert ein eigenes MapLibre-Protokoll die Kacheln aus IndexedDB, mit einem Stil für das Protomaps-Schema. Stil, Sprites und Schriften für lateinische, griechische und kyrillische Zeichen liefert die App selbst aus.
- **Größenangabe:** Sie steht vor dem Laden exakt fest, weil das Inhaltsverzeichnis der Datei die Länge jeder Kachel nennt.
- **Aktualisieren:** nur auf Knopfdruck. Die alte Kachel bleibt, bis die neue gespeichert ist.
- **Sicherheit:** Der Kartenspeicher kommt in `connect-src` der Schutz-Header. Er sieht IP-Adresse und angeforderte Kacheln, also ungefähr das Reisegebiet, aber keine Reisedaten.
- **Lizenz:** Die Karte zeigt „OpenStreetMap“ und „Protomaps“ dauerhaft an (ODbL).
- **Entscheidung festhalten:** Ein neues ADR ersetzt ADR 0005, weil Lastenheft 5.4 Pakete mit Prüfsumme je Datei vorsieht. Version und Abdeckung bleiben je Karte erhalten; statt einer Prüfsumme über ein Archiv wird jede Kachel auf vollständige Länge und lesbares Entpacken geprüft.

## Risiken

- **Die kostenlose Quelle ist nicht zugesichert.** Source Cooperative rät davon ab, seine Dateien direkt aus fremden Seiten einzubinden, und kann den Zugriff ändern. Die Datei dort stammt vom 31.03.2026. Bereits geladene Karten bleiben in jedem Fall nutzbar. Fällt die Quelle weg, ist der nächste kostenlose Weg ein eigener Ausschnitt bei Cloudflare R2 (10 GB frei, neues Konto).
- **iOS kann Speicher räumen.** Als App auf dem Home-Bildschirm ist das Risiko kleiner. Die App prüft beim Start, ob die Karten noch vollständig sind, und sagt es, wenn nicht.
- **Zwei Detailstufen in einer Karte** sind der technisch unsicherste Punkt. Er wird zuerst ausprobiert.

## Meine Festlegungen

Diese Punkte standen nicht in den Anforderungen und lassen sich ändern:

- feiner Streifen 10 km, Stufen wie in der Tabelle
- Rückfrage ab 14 Tagen vor Reisebeginn
- neue Umgebungskarte ab 100 km Entfernung
- ab 300 km zwischen zwei Stationen lässt sich die Strecke abwählen
- „Region“ ist ein selbst gewählter Kartenausschnitt in grober Stufe
- Karten bleiben beim Abmelden auf dem Gerät, die übrigen lokalen Daten werden wie bisher gelöscht; die Namen der Karten werden dabei entfernt

## Offen für die Umsetzung

Zusammenfassen benachbarter Bereichsabfragen, Zahl paralleler Abfragen, Berechnung der Kachelmenge aus der Route, Darstellung der vergrößerten Kachel.

## Prüfen

- Tests für die Kachelmenge (Route, ohne Route, Datumsgrenze, hohe Breiten), für das Löschen gemeinsam genutzter Kacheln und für das Fortsetzen.
- Browsertest: laden, Flugmodus, Neustart, Karte ansehen, Karte löschen.
- Ein Test auf einem echten iPhone, bevor die Funktion als fertig gilt.
