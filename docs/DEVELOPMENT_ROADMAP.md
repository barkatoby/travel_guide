# Roadmap

| Schritt | Auftrag                                              | Stand     | Fertig, wenn ...                                                                 |
| ------- | ---------------------------------------------------- | --------- | -------------------------------------------------------------------------------- |
| 0       | [Projektgrundlage](auftraege/Auftrag_0.md)           | umgesetzt | Struktur, Dokumente und Skills vorhanden sind und `npm run check` besteht        |
| 1       | [Datenbank und Rechte](auftraege/Auftrag_1.md)       | umgesetzt | Migrationen laufen und RLS-Tests für jede Rolle und für Fremde bestehen          |
| 2       | [Frontend](auftraege/Auftrag_2.md)                   | teilweise | Reisen, Orte und Tagesplan mit echten Daten auf Handy und Desktop bedienbar sind |
| 3       | [Karte](auftraege/Auftrag_3.md)                      | teilweise | Orte und Routen auf der Karte erscheinen und filterbar sind                      |
| 4       | [Offline](auftraege/Auftrag_4.md)                    | teilweise | App, Daten und Karte nach Neustart im Flugmodus funktionieren                    |
| 5       | [KI-Assistent](auftraege/Auftrag_5.md)               | offen     | Recherche mit Quellen läuft und keine Änderung ohne Bestätigung möglich ist      |
| 6       | [Erweiterte Reisefunktionen](auftraege/Auftrag_6.md) | teilweise | jedes Modul Rollen beachtet, getestet ist und offline geht, wo es sinnvoll ist   |
| 7       | [Abnahme](auftraege/Auftrag_7.md)                    | offen     | alle P0- und P1-Kriterien getestet sind                                          |

## Was umgesetzt ist

- Übersicht über die aktuellen Reisen mit Aktivitäten, Buchungen, Ausgaben und Offline-Stand. Seit dem Menüumbau ist die Startseite das Dashboard der anstehenden Reise; diese Übersicht erscheint nur ohne eine solche.
- Anmeldung, Reisen mit Rollen und Einladung per Link, Regionen, Titelbild, Duplizieren.
- Orte mit Region und Fotos, Kategorien, Filtern, Quellen, persönlichen Angaben und Übernachtungsangaben; Suche in der Nähe und Import recherchierter Einschätzungen ([ADR 0013](adr/0013-recherche-im-projekt.md)).
- „Entdecken“ je Reise: Sehenswertes und Aktivitäten mit Fotos, Sternen (eigene oder Claudes Einschätzung), Filtern und Detailansicht ([Entwurf](superpowers/specs/2027-01-01-entdecken-design.md)).
- Freistehplätze: Agent „Lagerfuchs“ (`.claude/agents/lagerfuchs.md`) und Filter „Freistehen“ in „Entdecken“ ([Entwurf](superpowers/specs/2027-01-02-lagerfuchs-design.md), [ADR 0022](adr/0022-freistehen-trotz-verbot.md)). Ein echter Suchlauf steht aus.
- Dunkles Design und Reise-Dashboard als Startseite, „Heute“ als eigene Seite, Tagesplan als Liste mit geöffnetem Tag ([Entwurf](superpowers/specs/2027-01-01-design-dashboard-design.md)).
- Tagesplan mit Zwischenstopps (auch per Ziehen, auf andere Tage), Tage verschieben, einfügen, teilen und zusammenführen; Straßenrouten nach Fahrzeugmaßen mit Schotter-Alternative ([ADR 0011](adr/0011-routing-und-adresssuche.md)).
- Programm je Reisetag (Notiz, Aktivitäten, Buchungen) und Tankstopps aus Strecke, Verbrauch und Tankgröße mit Tankstellensuche an der Stelle.
- Karte mit Markern, Ebenen, Filtern, Standort, Umkreissuche und Navigation in externe Apps ([Karten](KARTEN.md)).
- Offline-Prüfung in den Einstellungen und Fotos gezielt offline speichern.
- Passwortänderung mit altem Passwort, Abmelden auf allen Geräten, Fehlerseite.
- Offline-Daten, Abgleich mit Konfliktlösung, installierbare App und Offline-Karten ([Offline-Betrieb](OFFLINE.md), [ADR 0010](adr/0010-offline-kacheln.md)).
- Claude-Anbindung über einen eigenen Connector: lesen und vorschlagen, Bestätigung in der App ([ADR 0021](adr/0021-claude-connector.md)).
- Import ganzer Reisen und Routen aus Claude als Datei, mit Vorschau und Zustimmung ([Importformat](IMPORTFORMAT.md), [ADR 0017](adr/0017-reiseplan-import.md)).
- Fehlerprotokoll auf dem Gerät und ein Aufräumskript für verwaiste Fotodateien.
- Wanderungen mit Start, Ziel, Saison, Sicherheitshinweisen, Höhenprofil und GPX-Export (die Originaldatei wird nicht aufbewahrt).
- Kosten teilen mit Abrechnung und Plan je Kategorie ([ADR 0018](adr/0018-kosten-teilen.md)).
- Budget, Journal mit Fotos, Aktivitäten mit GPX-Import, Buchungen, Packliste, offene Punkte, Wetter und Regenradar ([ADR 0008](adr/0008-wetter-und-regenradar.md)).

## Was fehlt

Stand des Abgleichs: 29.12.2026, Lastenheft und Aufträge gegen den Code auf `main` gelesen. Aufwand: **klein** = wenige Stellen ohne Datenbankänderung, **mittel** = neue Oberfläche oder kleine Migration, **groß** = neues Modul. Die Priorität folgt Lastenheft, Abschnitt 11.

### Braucht vorher eine Entscheidung

| Prio | Fehlt                                                                         | Quelle | Offene Frage                        | Aufwand |
| ---- | ----------------------------------------------------------------------------- | ------ | ----------------------------------- | ------- |
| P3   | Geplante Einzelkosten (Budget je Kategorie ist gebaut)                        | LH 3.8 | Reicht das Gesamtbudget?            | mittel  |
| Rest | Status einer Reise selbst setzen (bisher aus den Daten abgeleitet)            | LH 3.2 | Setzbar oder Abweichung festhalten? | klein   |
| Rest | Amtliche Regeln zum Freistehen je Land in der App (bisher nur Quellen je Ort) | LH 3.6 | Wo sollen sie stehen?               | mittel  |

### Entschieden am 29.12.2026

- **Kein Mailversand.** Einladungen bleiben ein Link zum Weitergeben, „Passwort vergessen“ per E-Mail wird nicht gebraucht. Ohne eigenen Mailversand stellt Supabase solche Mails nur an das eigene Projektteam zu ([Supabase](https://supabase.com/docs/guides/auth/auth-smtp)).
- **Kein KI-Assistent in der App, solange er Geld kostet** (Lastenheft 4, Auftrag 5, Abnahmekriterien 13 bis 15). Der Anthropic-Schlüssel hat kein kostenloses Kontingent ([Preise](https://platform.claude.com/docs/en/about-claude/pricing)).

### Abnahme (Auftrag 7)

| Fehlt                                                                                          | Jetzt möglich?          |
| ---------------------------------------------------------------------------------------------- | ----------------------- |
| Abnahmebericht, Sicherheitsprüfung des Endstands                                               | ja, nach den Funktionen |
| Leistung mit mehreren tausend Orten messen                                                     | ja                      |
| Browsertests zusätzlich in WebKit (die iPhone-Maße laufen bisher in Chromium)                  | ja                      |
| Backup- und Wiederherstellungskonzept                                                          | ja                      |
| Deployment-Anleitung (Hosting: ADR 0020)                                                       | ja                      |
| Test auf echtem iPhone (Installation, Flugmodus, Offline-Karte einer langen Route, Standort)   | ja, die App ist online  |
| Adresssuche, Ortssuche, Routen, Wetter und Regenradar mit echten Diensten durch die Oberfläche | ja, die App ist online  |

## Empfohlene Reihenfolge

1. Claude-Anbindung in Supabase einschalten und am Telefon erproben ([Anleitung](CLAUDE_ANBINDUNG.md)).
2. Die übrigen P3- und Rest-Zeilen.
3. Abnahme; dazu die iPhone-Prüfungen.

## Größte Risiken

| Risiko                                                           | Umgang damit                                                                      |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| iOS löscht lokale Daten bei Platzmangel oder langer Nichtnutzung | Früh auf einem echten iPhone testen, Verlust erkennen, erneuten Download anbieten |
| Offline-Karten werden zu groß für ein Handy                      | Größe vor dem Bau messen, Zoomstufen begrenzen, feinen Streifen schmal            |
| Lücke in einer RLS-Policy                                        | Tests mit fremdem Benutzer für jede Tabelle                                       |
| KI erfindet Orte oder Angaben                                    | Quellenpflicht, sichtbarer Prüfstatus, keine Koordinaten ohne Beleg               |
| Die kostenlose Kartenquelle fällt weg                            | Quelle per Umgebungsvariable tauschbar, geladene Karten bleiben                   |
