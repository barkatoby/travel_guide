# Entwurf: Claude-Anbindung über einen eigenen Connector

Freigegeben am 31.12.2026.

## Absicht

In Claude (auch am Telefon) über die eigenen Reisen sprechen. Claude kennt den Stand in der App und kann Änderungen vorschlagen. Die App bleibt kostenfrei: keine KI in der App, kein API-Schlüssel.

## Ziele

- Die App ist ein eigener Connector: MCP-Endpunkt mit Anmeldung über das App-Konto (Supabase OAuth 2.1, Beta).
- Claude liest Reisen, Tage, Orte, Routen und das geplante Budget.
- Claude legt Änderungen und neue Reisen nur als Vorschlag ab. Übernommen wird in der App, mit Vorher und Nachher und Auswahl je Eintrag (vorhandene Importvorschau).
- Private Notizen, Buchungsnummern und Daten von Mitreisenden bekommt Claude nicht. Das sperrt die Datenbank.
- Die Verbindung lässt sich in der App trennen.

## Nicht Teil

Ausgaben, Packliste, Journal, Aktivitäten, Buchungen. Kein Löschen, kein direktes Schreiben.

## Ansätze

1. **Eigener Connector mit OAuth und Vorschlägen** (gewählt): echte Anbindung, nutzt Importvorschau und Rechte der Datenbank.
2. Nur Dateien hin und her: besteht schon, keine Anbindung.
3. Geheimer Link ohne Anmeldung: Geheimnis in der Adresse, unsicher.

## Entscheidungen

- Werkzeuge: `list_trips`, `get_trip` (im Importformat, je Tag mit Datum), `propose_plan`.
- Ein Token einer verbundenen App trägt den Anspruch `client_id`. Solche Tokens dürfen nur die Tabellen der Reiseplanung lesen und nur Vorschläge anlegen. Die übrigen Server-Endpunkte lehnen sie ab.
- Die Zustimmungsseite erlaubt nur Rücksprungadressen von Claude.
- Vorschläge liegen in `ai_action_proposals` (ADR 0006); für neue Reisen ohne `trip_id`.
