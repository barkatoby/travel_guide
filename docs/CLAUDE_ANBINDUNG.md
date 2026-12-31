# Claude verbinden

## Einmalig in Supabase

1. **Authentication → OAuth Server:** einschalten, „Authorization Path“ auf `/oauth/consent`, „Allow Dynamic OAuth Apps“ einschalten.
2. **Authentication → URL Configuration:** „Site URL“ auf die Adresse der App, ohne Schrägstrich am Ende.

## In Claude

1. Einstellungen → Connectors → eigenen Connector hinzufügen (am besten am Rechner oder unter claude.ai).
2. Adresse: `<Adresse der App>/api/mcp`. Sie steht in der App unter „Einstellungen → Claude“.
3. Verbinden, in der App anmelden, „Zugriff erlauben“.

Danach gilt der Connector auch in der Claude-App am Telefon.

## Benutzen

„Zeig mir meine Reise“, „Schieb an Tag 3 einen Stopp ein“. Vorschläge erscheinen in der App unter „Vorschläge von Claude“ (Übersicht, Reisen, Tagesplanung). Erst „Übernehmen“ ändert etwas. Trennen: Einstellungen → Claude.

## Was Claude sieht

Reisen, Tage samt Tagesnotizen, Orte mit Quellen, Routen mit den gefahrenen Etappen, geplantes Budget, Fahrzeugangaben der Reise und die eigene Rolle. Keine Buchungen, Ausgaben, Notizeinträge, Fotos, Journaleinträge oder Angaben zu Mitreisenden.

Freitexte an Reisen, Tagen und Orten werden mit übertragen.
