Implementiere das Backend und die Datenbank für das Personal Travel Dashboard.

Grundlage:
- Lastenheft Version 1.0
- ARCHITECTURE.md
- DATA_MODEL.md

TECHNOLOGIE:
Supabase PostgreSQL und PostGIS.

AUFGABEN:

1. Erstelle alle benötigten Datenbanktabellen.
2. Definiere Primär- und Fremdschlüssel.
3. Implementiere UUID-basierte IDs.
4. Definiere Indizes.
5. Implementiere PostGIS-Geodaten.
6. Erstelle Datenbankmigrationen.
7. Implementiere Benutzerprofile.
8. Implementiere Reisen.
9. Implementiere Trip Memberships.
10. Implementiere Einladungen.
11. Implementiere die Rollen Owner, Editor und Viewer.
12. Implementiere Row Level Security.
13. Implementiere persönliche und gemeinsame Datenbereiche.
14. Erstelle TypeScript-Typen für sämtliche Tabellen.
15. Erstelle automatisierte Berechtigungstests.

SICHERHEIT:

Jede Datenbankabfrage muss die Berechtigungen des angemeldeten Benutzers berücksichtigen.

Es darf keine Möglichkeit geben, über manipulierte IDs fremde Reisedaten zu lesen oder zu verändern.

Verwende keine Service-Role-Schlüssel im Frontend.

ABNAHME:

- Benutzer können Reisen erstellen.
- Benutzer können Mitreisende einladen.
- Rollen werden korrekt durchgesetzt.
- Private Daten bleiben privat.
- RLS-Tests bestehen.

Dokumentiere sämtliche Tabellen und Beziehungen.
