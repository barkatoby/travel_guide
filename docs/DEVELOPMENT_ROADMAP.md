# Roadmap

| Schritt | Auftrag                                              | Stand     | Fertig, wenn ...                                                                 |
| ------- | ---------------------------------------------------- | --------- | -------------------------------------------------------------------------------- |
| 0       | [Projektgrundlage](auftraege/Auftrag_0.md)           | umgesetzt | Struktur, Dokumente und Skills vorhanden sind und `npm run check` besteht        |
| 1       | [Datenbank und Rechte](auftraege/Auftrag_1.md)       | umgesetzt | Migrationen laufen und RLS-Tests für jede Rolle und für Fremde bestehen          |
| 2       | [Frontend](auftraege/Auftrag_2.md)                   | teilweise | Reisen, Orte und Tagesplan mit echten Daten auf Handy und Desktop bedienbar sind |
| 3       | [Karte](auftraege/Auftrag_3.md)                      | teilweise | Orte und Routen auf der Karte erscheinen und filterbar sind                      |
| 4       | [Offline](auftraege/Auftrag_4.md)                    | begonnen  | App, Daten und Karte nach Neustart im Flugmodus funktionieren                    |
| 5       | [KI-Assistent](auftraege/Auftrag_5.md)               | offen     | Recherche mit Quellen läuft und keine Änderung ohne Bestätigung möglich ist      |
| 6       | [Erweiterte Reisefunktionen](auftraege/Auftrag_6.md) | begonnen  | jedes Modul Rollen beachtet, getestet ist und offline geht, wo es sinnvoll ist   |
| 7       | [Abnahme](auftraege/Auftrag_7.md)                    | offen     | alle P0- und P1-Kriterien getestet sind                                          |

Auftrag 2 nennt Aktivitäten, Camping, Budget und Reisejournal bereits in der Navigation, ihre Funktionen kommen erst mit Auftrag 6. Vorschlag: Ein Menüpunkt erscheint, sobald sein Bereich funktioniert.

Auftrag 2: Anmeldung, Übersicht, Reisen mit Rollen und Einladungen, Orte mit Filtern und Quellen sowie Tagesplanung sind umgesetzt und in Desktop- und iPhone-Maßen getestet. Aus Lastenheft 3.2 und 3.5 fehlen noch: Reise duplizieren, Titelbild, Regionen, Tage verschieben, Etappen teilen und zusammenführen und Ziehen mit der Maus (sortiert wird mit Pfeiltasten). Alternativrouten und geplante gegen tatsächliche Etappen kommen mit den Routen in Auftrag 3. Auf echtem iPhone-Safari ist noch nichts geprüft.

Auftrag 3: Karte mit kategorisierten Markern, Ebenen, Filtern, Details, Standort, Umkreissuche, Luftlinien je Reisetag und Navigation in externe Apps ist umgesetzt ([Karten](KARTEN.md)). Straßenrouten nach Fahrzeugmaßen mit Schotter-Alternative und die Adresssuche sind umgesetzt ([ADR 0011](adr/0011-routing-und-adresssuche.md)). Die Adresssuche ist gegen den echten Dienst geprüft, Route Handler und Oberfläche noch nicht mit echtem Schlüssel.

Auftrag 4: Lokale Datenbank, Warteschlange, Konfliktlösung, installierbare App und Diagnose sind umgesetzt und in Chromium getestet ([Offline-Betrieb](OFFLINE.md)). Offline-Karten entlang der Route sind umgesetzt ([ADR 0010](adr/0010-offline-kacheln.md)). Es fehlt ein Test auf einem echten iPhone. Die Migration `20261229100000_sync.sql` muss vor der Nutzung im gehosteten Projekt eingespielt werden.

Auftrag 2, Nachtrag: Regionen als freie Namen, Titelbild, Duplizieren einer Reise (ohne Mitglieder, Kosten, Journal, Buchungen und Fotos) sowie Tage verschieben, einfügen, teilen und zusammenführen. Dabei bleiben die Daten der Tage, ihr Inhalt wandert. Die Migrationen `20261229120000_trip_extras.sql` und `20261229120100_media_storage.sql` müssen im gehosteten Projekt eingespielt sein.

Auftrag 6: Umgesetzt sind Budget (Reiter einer Reise: Ausgaben, Kurse, Kategorien, Tage, gleiche Anteile je Person) und Journal (Text, Zeit, Reisetag, Ort, Standort, privat oder geteilt), beides offline. „Geplant“ ist das Budget der Reise; geplante Einzelkosten kennt das Datenmodell nicht. Dazu kommen Aktivitäten (mit GPX-Import), Buchungen und Angaben zu Übernachtungsplätzen. Fotos im Journal und als Titelbild sind umgesetzt. Die Übersicht einer Reise zeigt das Wetter je Station und am Standort, die Karte ein zuschaltbares Regenradar ([ADR 0008](adr/0008-wetter-und-regenradar.md)). Ein Höhenprofil speichert das Datenmodell nicht: Von einer GPX-Datei bleiben Kennzahlen und Linie, ohne Verknüpfung zur Aktivität.

Orte finden: Suche rund um einen Punkt in einer Reise, Links zu Portalen und Import recherchierter Einschätzungen sind umgesetzt ([ADR 0013](adr/0013-recherche-im-projekt.md)). Die Migration `20261229220000_research.sql` muss im gehosteten Projekt eingespielt sein. Die Suche ist mit dem echten Schlüssel noch nicht durch die Oberfläche geprüft.

Der Wetterdienst ist auch für das KI-Werkzeug in Auftrag 5 da.

Auftrag 1: Migrationen und RLS-Tests bestehen lokal. Die Datenbank liegt in der Region Frankfurt (eu-central-1); dort sind alle Migrationen eingespielt. Einladungen funktionieren als Link, der Versand per E-Mail fehlt noch.

## Offene Entscheidungen

| Frage                                                              | Nötig vor |
| ------------------------------------------------------------------ | --------- |
| Dienst für den Versand von Einladungen per E-Mail                  | Auftrag 2 |
| Anbieter für Strecken und Fahrzeiten (das Lastenheft nennt keinen) | Auftrag 3 |

## Größte Risiken

| Risiko                                                           | Umgang damit                                                                      |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| iOS löscht lokale Daten bei Platzmangel oder langer Nichtnutzung | Früh auf einem echten iPhone testen, Verlust erkennen, erneuten Download anbieten |
| Offline-Karten werden zu groß für ein Handy                      | Größe vor dem Bau messen, Zoomstufen begrenzen, feinen Streifen schmal            |
| Lücke in einer RLS-Policy                                        | Tests mit fremdem Benutzer für jede Tabelle                                       |
| KI erfindet Orte oder Angaben                                    | Quellenpflicht, sichtbarer Prüfstatus, keine Koordinaten ohne Beleg               |
| Die kostenlose Kartenquelle fällt weg                            | Quelle per Umgebungsvariable tauschbar, geladene Karten bleiben                   |
