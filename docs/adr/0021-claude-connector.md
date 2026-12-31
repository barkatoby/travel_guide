# 0021: Claude greift über einen eigenen Connector zu

- Status: angenommen
- Datum: 2026-12-31

## Kontext

Das Lastenheft (Abschnitt 4, Auftrag 5) sieht die Claude API in der App vor. Sie hat kein kostenloses Kontingent, die App soll aber nichts kosten.

## Entscheidung

- Keine KI in der App. Die App ist ein MCP-Server (`/api/mcp`), den der Benutzer in Claude als eigenen Connector einträgt.
- Anmeldung über den OAuth-2.1-Server von Supabase (Beta, ohne Aufpreis) mit dynamischer Registrierung. Die Zustimmungsseite `/oauth/consent` erlaubt nur die Rücksprungadressen von Claude.
- Werkzeuge: `list_trips`, `get_trip`, `propose_plan`. Ein Vorschlag liegt im Importformat in `ai_action_proposals`; übernommen wird er in der App über die Vorschau aus ADR 0017. Damit gilt ADR 0006 auch hier.
- Ein OAuth-Token trägt `client_id`. Die Datenbank lässt damit nur die Reiseplanung lesen und nur Vorschläge anlegen: Trigger sperren das Schreiben (auch in Funktionen mit Sonderrechten), restriktive Policies das Lesen und den Speicher. Die übrigen Endpunkte der App lehnen solche Tokens ab. Der Anmeldedienst sperrt sie für Kontoänderungen.

## Folgen

- Die KI-Abnahmekriterien 13 bis 15 sind über Claude erfüllt, nicht über eine KI in der App. Rechercheaufträge und Kosten je Anfrage entfallen.
- Jede neue Tabelle braucht den Trigger `a_block_oauth` und eine Entscheidung zum Lesen; `160_oauth_client.test.sql` schlägt sonst fehl.
- Nach dem Trennen bleibt ein ausgegebenes Token für direkte Datenbankzugriffe bis zu seinem Ablauf (eine Stunde) gültig. Der Connector lehnt es sofort ab, sofern der Anmeldedienst die Sitzung beendet hat.
