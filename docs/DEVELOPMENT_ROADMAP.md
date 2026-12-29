# Roadmap

| Schritt | Auftrag                                        | Stand     | Fertig, wenn ...                                                                 |
| ------- | ---------------------------------------------- | --------- | -------------------------------------------------------------------------------- |
| 0       | [Projektgrundlage](auftraege/Auftrag_0.md)     | umgesetzt | Struktur, Dokumente und Skills vorhanden sind und `npm run check` besteht        |
| 1       | [Datenbank und Rechte](auftraege/Auftrag_1.md) | offen     | Migrationen laufen und RLS-Tests für jede Rolle und für Fremde bestehen          |
| 2       | [Frontend](auftraege/Auftrag_2.md)             | offen     | Reisen, Orte und Tagesplan mit echten Daten auf Handy und Desktop bedienbar sind |
| 3       | [Karte](auftraege/Auftrag_3.md)                | offen     | Orte und Routen auf der Karte erscheinen und filterbar sind                      |
| 4       | [Offline](auftraege/Auftrag_4.md)              | offen     | App, Daten und Karte nach Neustart im Flugmodus funktionieren                    |
| 5       | [KI-Assistent](auftraege/Auftrag_5.md)         | offen     | Recherche mit Quellen läuft und keine Änderung ohne Bestätigung möglich ist      |
| 7       | [Abnahme](auftraege/Auftrag_7.md)              | offen     | alle P0- und P1-Kriterien getestet sind                                          |

Budget, Journal, Fotos, GPX, Wetter und Buchungen sind im Lastenheft P3. Auftrag 2 nennt Budget und Journal bereits in der Navigation. Vorschlag: In Auftrag 2 erscheinen nur Menüpunkte, deren Bereich funktioniert.

## Offene Entscheidungen

| Frage                                                              | Nötig vor |
| ------------------------------------------------------------------ | --------- |
| Supabase-Projekt und Serverregion                                  | Auftrag 1 |
| Dienst für den Versand von Einladungen per E-Mail                  | Auftrag 1 |
| Anbieter für Strecken und Fahrzeiten (das Lastenheft nennt keinen) | Auftrag 3 |
| Anbieter für die Adress- und Ortssuche                             | Auftrag 3 |
| Speicherort der Kartenpakete, abhängig von Dateigröße und Kosten   | Auftrag 4 |
| Wetterdienst                                                       | Auftrag 5 |
| Inhalt von Auftrag 6, der im Repository fehlt                      | Auftrag 7 |

## Größte Risiken

| Risiko                                                           | Umgang damit                                                                      |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| iOS löscht lokale Daten bei Platzmangel oder langer Nichtnutzung | Früh auf einem echten iPhone testen, Verlust erkennen, erneuten Download anbieten |
| Kartenpakete werden zu groß für ein Handy                        | Größe vor dem Bau messen, Zoomstufen begrenzen, Regionen teilen                   |
| Lücke in einer RLS-Policy                                        | Tests mit fremdem Benutzer für jede Tabelle                                       |
| KI erfindet Orte oder Angaben                                    | Quellenpflicht, sichtbarer Prüfstatus, keine Koordinaten ohne Beleg               |
