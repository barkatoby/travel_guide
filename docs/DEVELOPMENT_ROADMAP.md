# Roadmap

| Schritt | Auftrag                                              | Stand     | Fertig, wenn ...                                                                 |
| ------- | ---------------------------------------------------- | --------- | -------------------------------------------------------------------------------- |
| 0       | [Projektgrundlage](auftraege/Auftrag_0.md)           | umgesetzt | Struktur, Dokumente und Skills vorhanden sind und `npm run check` besteht        |
| 1       | [Datenbank und Rechte](auftraege/Auftrag_1.md)       | im Test   | Migrationen laufen und RLS-Tests für jede Rolle und für Fremde bestehen          |
| 2       | [Frontend](auftraege/Auftrag_2.md)                   | offen     | Reisen, Orte und Tagesplan mit echten Daten auf Handy und Desktop bedienbar sind |
| 3       | [Karte](auftraege/Auftrag_3.md)                      | offen     | Orte und Routen auf der Karte erscheinen und filterbar sind                      |
| 4       | [Offline](auftraege/Auftrag_4.md)                    | offen     | App, Daten und Karte nach Neustart im Flugmodus funktionieren                    |
| 5       | [KI-Assistent](auftraege/Auftrag_5.md)               | offen     | Recherche mit Quellen läuft und keine Änderung ohne Bestätigung möglich ist      |
| 6       | [Erweiterte Reisefunktionen](auftraege/Auftrag_6.md) | offen     | jedes Modul Rollen beachtet, getestet ist und offline geht, wo es sinnvoll ist   |
| 7       | [Abnahme](auftraege/Auftrag_7.md)                    | offen     | alle P0- und P1-Kriterien getestet sind                                          |

Auftrag 2 nennt Aktivitäten, Camping, Budget und Reisejournal bereits in der Navigation, ihre Funktionen kommen erst mit Auftrag 6. Vorschlag: Ein Menüpunkt erscheint, sobald sein Bereich funktioniert.

Den Wetterdienst braucht schon das KI-Werkzeug in Auftrag 5, die Anzeige in der App folgt in Auftrag 6.

Auftrag 1: Migrationen und RLS-Tests bestehen lokal. Die Datenbank liegt in der Region Frankfurt (eu-central-1); ob die Migrationen dort eingespielt sind, steht noch aus. Einladungen funktionieren als Link, der Versand per E-Mail fehlt noch.

## Offene Entscheidungen

| Frage                                                              | Nötig vor |
| ------------------------------------------------------------------ | --------- |
| Dienst für den Versand von Einladungen per E-Mail                  | Auftrag 2 |
| Anbieter für Strecken und Fahrzeiten (das Lastenheft nennt keinen) | Auftrag 3 |
| Anbieter für die Adress- und Ortssuche                             | Auftrag 3 |
| Speicherort der Kartenpakete, abhängig von Dateigröße und Kosten   | Auftrag 4 |
| Wetterdienst                                                       | Auftrag 5 |

## Größte Risiken

| Risiko                                                           | Umgang damit                                                                      |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| iOS löscht lokale Daten bei Platzmangel oder langer Nichtnutzung | Früh auf einem echten iPhone testen, Verlust erkennen, erneuten Download anbieten |
| Kartenpakete werden zu groß für ein Handy                        | Größe vor dem Bau messen, Zoomstufen begrenzen, Regionen teilen                   |
| Lücke in einer RLS-Policy                                        | Tests mit fremdem Benutzer für jede Tabelle                                       |
| KI erfindet Orte oder Angaben                                    | Quellenpflicht, sichtbarer Prüfstatus, keine Koordinaten ohne Beleg               |
