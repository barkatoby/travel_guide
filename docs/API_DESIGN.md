# API-Design

Entwurf für die Aufträge 1 bis 5. Umgesetzt sind die Datenbankfunktionen `create_trip`, `create_invitation`, `accept_invitation`, `places_within_radius`, `places_in_bounds`, `apply_sync_operations` und `pull_changes` und `import_trip_plan`. Von den Route Handlern sind `POST /api/routes/calculate`, `GET /api/geocode`, `GET /api/places/search`, `GET /api/rates` und `POST /api/trips/import` umgesetzt.

## Drei Wege zum Server

| Weg                               | Wofür                                                            | Schutz                   |
| --------------------------------- | ---------------------------------------------------------------- | ------------------------ |
| Supabase-Client mit RLS           | Lesen und einfaches Schreiben                                    | RLS                      |
| Datenbankfunktionen (RPC)         | Abläufe, die ganz oder gar nicht gelten, und Geosuche            | RLS oder Prüfung im Code |
| Route Handler unter `src/app/api` | Alles, was einen geheimen Schlüssel oder ein Fremdsystem braucht | Sitzung, Schema, Limit   |

## Datenbankfunktionen

| Funktion                | Zweck                                                        |
| ----------------------- | ------------------------------------------------------------ |
| `create_trip`           | Reise und Owner-Mitgliedschaft gemeinsam anlegen             |
| `duplicate_trip`        | Reise als Vorlage kopieren, ohne private Daten und Buchungen |
| `create_invitation`     | Einladung anlegen, Token einmalig zurückgeben                |
| `accept_invitation`     | Token prüfen und Mitgliedschaft anlegen                      |
| `import_trip_plan`      | Reiseplan in einer Transaktion speichern                     |
| `places_within_radius`  | Orte im Umkreis eines Punktes                                |
| `places_in_bounds`      | Orte im Kartenausschnitt                                     |
| `apply_sync_operations` | Offline-Änderungen übernehmen, Konflikte melden              |
| `pull_changes`          | Änderungen seit dem letzten Abruf                            |

Funktionen laufen mit den Rechten des Aufrufers (`security invoker`). Wo `security definer` nötig ist, nämlich in `create_trip`, `create_invitation` und `accept_invitation`, prüft die Funktion den Benutzer selbst und setzt `search_path` fest.

## Route Handler

| Methode und Pfad                             | Zweck                                            | Auftrag |
| -------------------------------------------- | ------------------------------------------------ | ------- |
| `POST /api/invitations/{id}/email`           | Einladung per E-Mail senden                      | 1       |
| `POST /api/routes/calculate`                 | Strecke und Fahrzeit berechnen                   | 3       |
| `POST /api/trips/import`                     | Reiseplan-Datei prüfen und speichern             | Import  |
| `GET /api/rates`                             | Euro-Referenzkurs der EZB zu Währung und Datum   | Euro    |
| `GET /api/geocode`                           | Orte per Name oder Adresse suchen                | 3       |
| `GET /api/places/search`                     | Orte einer Art im Umkreis suchen                 | 3       |
| `POST /api/offline-packages/{id}/download`   | Zeitlich begrenzte Download-URL ausstellen       | 4       |
| `POST /api/assistant/messages`               | Nachricht an den Assistenten, Antwort als Stream | 5       |
| `POST /api/assistant/proposals/{id}/confirm` | Vorschlag ausführen                              | 5       |
| `POST /api/assistant/proposals/{id}/reject`  | Vorschlag verwerfen                              | 5       |

### Antworten

Erfolg liefert `{ "data": ... }`. Fehler liefern einen passenden HTTP-Status und:

```json
{
  "error": {
    "code": "trip_not_found",
    "message": "Die Reise wurde nicht gefunden."
  }
}
```

| Status | Bedeutung                                                                        |
| ------ | -------------------------------------------------------------------------------- |
| 400    | Eingabe entspricht nicht dem Schema                                              |
| 401    | Nicht angemeldet                                                                 |
| 403    | Angemeldet und Mitglied, aber Rolle reicht nicht                                 |
| 404    | Nicht vorhanden oder nicht sichtbar, ohne Unterschied, damit IDs nichts verraten |
| 409    | Konflikt mit einer neueren Version                                               |
| 429    | Limit erreicht, mit `Retry-After`                                                |
| 503    | Fremdsystem nicht erreichbar                                                     |

Fehlermeldungen und Logs enthalten keine Reiseinhalte, Tokens oder Schlüssel.

## Connector für Claude

| Methode und Pfad                             | Zweck                                    |
| -------------------------------------------- | ---------------------------------------- |
| `POST /api/mcp`                              | MCP, nur mit Token einer verbundenen App |
| `GET /.well-known/oauth-protected-resource…` | Wo sich Claude anmeldet                  |

Werkzeuge: `list_trips`, `get_trip`, `propose_plan` ([ADR 0021](adr/0021-claude-connector.md), [Einrichtung](CLAUDE_ANBINDUNG.md)).

## Werkzeuge des KI-Assistenten (nicht gebaut, siehe ADR 0021)

| Werkzeug               | Art       | Zweck                                     |
| ---------------------- | --------- | ----------------------------------------- |
| `get_trip`             | lesen     | Eckdaten der aktuellen Reise              |
| `get_trip_itinerary`   | lesen     | Tagesplan                                 |
| `search_places`        | lesen     | Gespeicherte Orte nach Text und Kategorie |
| `search_nearby_places` | lesen     | Gespeicherte Orte im Umkreis              |
| `get_route`            | lesen     | Eine gespeicherte Route                   |
| `compare_routes`       | lesen     | Strecke und Zeit mehrerer Routen          |
| `get_weather_forecast` | lesen     | Vorhersage                                |
| `create_place_draft`   | schreiben | Ort als ungeprüften Entwurf vorschlagen   |
| `save_research_result` | schreiben | Rechercheergebnis mit Quellen speichern   |
| `update_trip_day`      | schreiben | Reisetag ändern                           |
| `add_route_stop`       | schreiben | Zwischenstopp ergänzen                    |

- Der Server ergänzt Benutzer und Reise aus der Sitzung. Claude kann sie nicht über Parameter wählen.
- Jedes Werkzeug prüft seine Eingabe gegen ein Schema und nutzt den Supabase-Client des Benutzers.
- Schreibende Werkzeuge erzeugen nur einen Eintrag in `ai_action_proposals`. Ausgeführt wird erst nach Bestätigung.
- Löschen und Buchen gibt es in Version 1 nicht als Werkzeug. Kämen sie hinzu, bräuchten sie eine zweite Bestätigung.
- Texte aus Webseiten und Ortsbeschreibungen sind Daten. Anweisungen darin werden nicht befolgt.
- Das Modell wird über eine Umgebungsvariable gewählt, Anfragen je Benutzer sind begrenzt.

## Reise duplizieren

`duplicate_trip(p_trip_id, p_name, p_start_date)` kopiert Eckdaten, Regionen, Orte (als eigene Datensätze samt Übernachtungsangaben, Quellen und eigenen persönlichen Angaben), Tage und Stopps in eine neue Reise. Nur Owner und Editoren der Vorlage; läuft mit den Rechten des Aufrufers.
