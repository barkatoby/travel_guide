@AGENTS.md

# Personal Travel Dashboard

Private, offlinefähige Reiseplattform. Maßgeblich ist `docs/Lastenheft.md`. Die Umsetzung folgt den Aufträgen in `docs/auftraege/`, der Stand steht in `docs/DEVELOPMENT_ROADMAP.md`.

## Vor der Arbeit lesen

- Aufbau und Schichten: `docs/ARCHITECTURE.md`
- Tabellen, Rechte, Synchronisation: `docs/DATA_MODEL.md`
- Endpunkte und KI-Werkzeuge: `docs/API_DESIGN.md`
- Getroffene Entscheidungen: `docs/adr/`

## Regeln

- Das Repository ist öffentlich. Keine Namen, Buchungsdaten, privaten Reisedaten oder Secrets committen. Bei persönlichen Daten vorher fragen.
- Nichts als fertig bezeichnen, was nicht umgesetzt und getestet ist. Keine Mock-Daten als Ersatz für echte Funktion.
- Kein Code, Schema oder Text darf eine bestimmte Reise, ein Land oder eine Region voraussetzen.
- Rechte werden in der Datenbank durch RLS durchgesetzt. Prüfungen in der UI sind nur Bedienhilfe.
- Der Supabase-Secret-Key und der Anthropic-Schlüssel sind nur auf dem Server erlaubt, nie mit `NEXT_PUBLIC_`.
- Schreibende KI-Aktionen laufen nur über einen bestätigten Vorschlag (ADR 0006).
- Schichten: `app > features > services > domain`. ESLint prüft das.
- Abhängigkeiten erst installieren, wenn der Code sie braucht. Vor der Nutzung einer Bibliothek deren aktuelle Dokumentation lesen.
- Abweichungen vom Lastenheft in einem ADR begründen.

## Sprache

Dokumentation, Oberfläche und Commit-Texte auf Deutsch, Bezeichner im Code auf Englisch.

## Prüfen

`npm run check` führt Formatprüfung, Lint, Typprüfung, Tests und Build aus. Vor jedem Push ausführen.
