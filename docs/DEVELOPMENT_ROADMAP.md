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

- Anmeldung, Reisen mit Rollen und Einladung per Link, Regionen, Titelbild, Duplizieren.
- Orte mit Kategorien, Filtern, Quellen, persönlichen Angaben und Übernachtungsangaben; Suche in der Nähe und Import recherchierter Einschätzungen ([ADR 0013](adr/0013-recherche-im-projekt.md)).
- Tagesplan mit Zwischenstopps, Tage verschieben, einfügen, teilen und zusammenführen; Straßenrouten nach Fahrzeugmaßen mit Schotter-Alternative ([ADR 0011](adr/0011-routing-und-adresssuche.md)).
- Karte mit Markern, Ebenen, Filtern, Standort, Umkreissuche und Navigation in externe Apps ([Karten](KARTEN.md)).
- Offline-Daten, Abgleich mit Konfliktlösung, installierbare App und Offline-Karten ([Offline-Betrieb](OFFLINE.md), [ADR 0010](adr/0010-offline-kacheln.md)).
- Budget, Journal mit Fotos, Aktivitäten mit GPX-Import, Buchungen, Packliste, offene Punkte, Wetter und Regenradar ([ADR 0008](adr/0008-wetter-und-regenradar.md)).

## Was fehlt

Stand des Abgleichs: 29.12.2026, Lastenheft und Aufträge gegen den Code auf `main` gelesen. Aufwand: **klein** = wenige Stellen ohne Datenbankänderung, **mittel** = neue Oberfläche oder kleine Migration, **groß** = neues Modul. Die Priorität folgt Lastenheft, Abschnitt 11.

### Paket A: eindeutig, ohne Entscheidung baubar

| Prio | Fehlt                                                                                                 | Quelle             | Aufwand |
| ---- | ----------------------------------------------------------------------------------------------------- | ------------------ | ------- |
| P0   | Stopps mit der Maus oder dem Finger ziehen, auch auf einen anderen Tag (bisher Pfeiltasten)           | LH 3.5             | mittel  |
| P0   | Bilder an Orten                                                                                       | LH 3.4             | mittel  |
| P0   | Region eines Ortes erfassen und anzeigen                                                              | LH 3.4             | klein   |
| P0   | Übersicht: Anzahl Aktivitäten, Buchungsstatus, Ausgaben zum Budget, Offline-Stand                     | LH 3.1             | klein   |
| P1   | Die Seite „Abgleich und Offline“ behauptet noch, Kartenbilder würden nicht gespeichert                | Fehler             | klein   |
| P1   | Offline-Funktion testen (Knopf in den Einstellungen)                                                  | LH 5.5             | klein   |
| P1   | Fotos gezielt für offline vormerken (bisher nur bereits angesehene)                                   | LH 5.2             | klein   |
| P3   | Wanderungen: Start und Ziel, Saison, Sicherheitshinweise, GPX-Datei aufbewahren, Strecke an Aktivität | LH 3.7             | mittel  |
| P3   | Höhenprofil (braucht gespeicherte Höhen)                                                              | LH 3.7             | mittel  |
| Rest | „Auf allen Geräten abmelden“, Passwortänderung mit altem Passwort                                     | Sicherheitsprüfung | klein   |
| Rest | Fehlerseite und Fehlerprotokoll                                                                       | LH 9               | klein   |
| Rest | Dateien im Speicher aufräumen, wenn Reise oder Konto gelöscht wird                                    | Datenmodell        | mittel  |

### Braucht vorher eine Entscheidung

| Prio | Fehlt                                                                                                              | Quelle          | Offene Frage                                      | Aufwand          |
| ---- | ------------------------------------------------------------------------------------------------------------------ | --------------- | ------------------------------------------------- | ---------------- |
| P0   | Tatsächliche Etappen erfassen und mit den geplanten vergleichen; die Kartenebene „Tatsächliche Routen“ bleibt leer | LH 3.3, 3.5     | GPX je Tag, besuchte Stopps oder Aufzeichnung?    | groß             |
| P0   | Eigene Alternativen je Tag speichern (bisher nur die automatische Schotter-Route)                                  | LH 3.5          | Ganze Tagesvariante oder nur andere Strecke?      | mittel           |
| P0   | Einladung per E-Mail (siehe unten)                                                                                 | LH 2.2          | Eigenes Mailprogramm oder Mailversand einrichten? | klein bis mittel |
| P2   | KI-Assistent: Recherche, Planung, bestätigte Schreibaktionen (Abnahmekriterien 13 bis 15)                          | LH 4, Auftrag 5 | Siehe unten                                       | groß             |
| P3   | Geplante Einzelkosten und geplantes Budget je Kategorie                                                            | LH 3.8          | Reicht das Gesamtbudget?                          | mittel           |
| Rest | Status einer Reise selbst setzen (bisher aus den Daten abgeleitet)                                                 | LH 3.2          | Setzbar oder Abweichung festhalten?               | klein            |
| Rest | Amtliche Regeln zum Freistehen je Land in der App (bisher nur Quellen je Ort)                                      | LH 3.6          | Wo sollen sie stehen?                             | mittel           |

**E-Mail:** Ohne eigenen Mailversand stellt Supabase Mails nur an Adressen des eigenen Projektteams zu, höchstens zwei je Stunde ([Supabase](https://supabase.com/docs/guides/auth/auth-smtp)). Das betrifft auch Registrierung und „Passwort vergessen“. Für Einladungen reicht ohne Kosten ein Knopf, der das eigene Mailprogramm mit dem Link öffnet; für die Passwort-Mails braucht es einen Mailversand.

**KI-Assistent** (Preise abgerufen am 29.12.2026):

- Anthropic-Schlüssel wie im Lastenheft: kein kostenloses Kontingent, Mindestkauf 5 US-Dollar, je Million Token 2 / 10 US-Dollar (Sonnet 5.6) oder 0,10 / 0,50 (Haiku 5.5, bis 100.000 Token je Anfrage), Websuche 10 US-Dollar je 1.000 Suchen. Max-, Ultra- und Team-Abos enthalten API-Guthaben ([Preise](https://platform.claude.com/docs/en/about-claude/pricing)).
- Ohne Zusatzkosten: Die App stellt ihre Werkzeuge als MCP-Server bereit, den Claude als eigener Connector nutzt; auch im Gratis-Tarif ist einer möglich ([Claude-Hilfe](https://support.claude.com/en/articles/11175166-custom-connectors)). Schreibende Aktionen würden weiter in der App bestätigt. Braucht eine öffentlich erreichbare Adresse und eine Anmeldung für den Connector, und das Gespräch findet in Claude statt, nicht in der App. Das wäre eine Abweichung vom Lastenheft (ADR nötig).

### Abnahme (Auftrag 7)

| Fehlt                                                                                          | Jetzt möglich?                |
| ---------------------------------------------------------------------------------------------- | ----------------------------- |
| Abnahmebericht, Sicherheitsprüfung des Endstands                                               | ja, nach den Funktionen       |
| Leistung mit mehreren tausend Orten messen                                                     | ja                            |
| Browsertests zusätzlich in WebKit (die iPhone-Maße laufen bisher in Chromium)                  | ja                            |
| Backup- und Wiederherstellungskonzept                                                          | ja                            |
| Deployment-Anleitung; ADR, warum Netlify statt Vercel                                          | ja                            |
| Test auf echtem iPhone (Installation, Flugmodus, Offline-Karte einer langen Route, Standort)   | erst, wenn die App online ist |
| Adresssuche, Ortssuche, Routen, Wetter und Regenradar mit echten Diensten durch die Oberfläche | erst, wenn die App online ist |

## Empfohlene Reihenfolge

1. Paket A, die P0- und P1-Zeilen.
2. Entscheidungen zu tatsächlichen Etappen, Alternativen und E-Mail, dann bauen.
3. KI-Assistent entscheiden und bauen.
4. Restliche P3- und Rest-Zeilen.
5. Abnahme; die iPhone-Prüfungen, sobald die App online ist.

## Größte Risiken

| Risiko                                                           | Umgang damit                                                                      |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| iOS löscht lokale Daten bei Platzmangel oder langer Nichtnutzung | Früh auf einem echten iPhone testen, Verlust erkennen, erneuten Download anbieten |
| Offline-Karten werden zu groß für ein Handy                      | Größe vor dem Bau messen, Zoomstufen begrenzen, feinen Streifen schmal            |
| Lücke in einer RLS-Policy                                        | Tests mit fremdem Benutzer für jede Tabelle                                       |
| KI erfindet Orte oder Angaben                                    | Quellenpflicht, sichtbarer Prüfstatus, keine Koordinaten ohne Beleg               |
| Die kostenlose Kartenquelle fällt weg                            | Quelle per Umgebungsvariable tauschbar, geladene Karten bleiben                   |
