Implementiere die KI-Integration des Personal Travel Dashboard.

TECHNOLOGIE:

- Anthropic Claude API
- Serverseitige Next.js API-Routen
- TypeScript
- Strukturierte Tool-Aufrufe
- Optional MCP

AUFGABEN:

1. Integriere die Claude API serverseitig.
2. Implementiere einen Reiseassistenten.
3. Implementiere Zugriff auf die aktuelle Reise.
4. Implementiere Zugriff auf gespeicherte POIs.
5. Implementiere strukturierte Rechercheergebnisse.
6. Implementiere Quellenverwaltung.
7. Implementiere Rechercheaufträge.
8. Implementiere Vorschläge für Tagesetappen.
9. Implementiere geografische Suche.
10. Implementiere Routenvergleiche.
11. Implementiere bestätigungspflichtige Schreibaktionen.

TOOLS:

- get_trip
- get_trip_itinerary
- search_places
- search_nearby_places
- get_route
- create_place_draft
- save_research_result
- update_trip_day
- add_route_stop
- compare_routes
- get_weather_forecast

SICHERHEIT:

Claude darf nur Daten abrufen, die der angemeldete Benutzer sehen darf.

Schreibende Aktionen dürfen nicht ohne explizite Bestätigung ausgeführt werden.

Buchungen und Löschungen benötigen eine zusätzliche Bestätigung.

KI-Ausgaben müssen von verifizierten Daten unterscheidbar sein.

Claude muss bei fehlenden Informationen nachfragen oder Unsicherheiten kenntlich machen.

Offline muss die restliche Anwendung unabhängig vom KI-Assistenten funktionieren.

Erstelle automatisierte Tests für Tool-Aufrufe, Berechtigungen und Freigabeprozesse.
