---
name: trip-plan-file
description: Eine mit dem Benutzer geplante Route oder Reise als Importdatei für die App schreiben. Verwenden, wenn ein Reiseplan oder eine Route in die App übernommen, exportiert oder als Datei ausgegeben werden soll.
---

# Reiseplan als Importdatei

Format und Regeln: `docs/IMPORTFORMAT.md`, Beispiel: `tests/fixtures/plan-example.json`.

1. **Planen** nach `.claude/skills/route-planning/SKILL.md`. Fehlen Gebiet, Zahl der Tage oder höchste Fahrzeit, nachfragen.
2. **Orte recherchieren** nach den Regeln in `.claude/agents/reiseblog-auswerter.md` und `.claude/skills/travel-research/SKILL.md`. Orte aus einer Recherche-Datei unverändert übernehmen und je eine `ref` ergänzen. Koordinaten nur mit gelesener Quelle, nie aus dem Gedächtnis.
   **Freistehen:** Für Übernachtungen ohne Campingplatz nach `.claude/agents/lagerfuchs.md` suchen oder dessen Dateien `lagerfuchs-*.json` verwenden. Neue Dateien erst mit `npm run spots:measure` nachmessen (`…-gemessen.json`). Die Einträge samt `wild_spot` unverändert übernehmen und als `overnight` des Tages setzen. Bei verbotenem oder riskantem Platz das in der Übergabe sagen und einen Ausweichplatz nennen.
3. **Budget vorausfüllen** (`trip.budget_plan`), beim Anlegen einer Reise immer. Euro für alle Personen und die ganze Reise, je Kategorie `fuel`, `ferry`, `toll`, `camping`, `accommodation`, `food`, `activity`, `other`. Zahl der Personen erfragen. Kraftstoff aus Kilometern, Verbrauch und aktuellem Preis; Fähren, Maut, Plätze und Aktivitäten aus Preisen der Betreiber mit Jahr. Was geschätzt ist, so nennen. Kategorien ohne Ausgaben weglassen.
   **Ziel: 700 € je Person und Woche.** Unter 500 € ist günstig, über 1000 € teuer. Auf das Ziel hin planen. Das Preisniveau wie bei Restaurants angeben, ohne die Grenzen zu nennen: € günstig, €€ mittel, €€€ teuer. Liegt die Summe darüber, das sagen, die größten Posten nennen und günstigere Varianten vorschlagen. Den Plan nicht kleinrechnen.
4. **Schreiben** nach `/mnt/project-files/reiseplaene/<thema>-<JJJJ-MM-TT>.json`, ohne diesen Ordner nach `privat/reiseplaene/`. Nie in eine versionierte Datei: Das Repository ist öffentlich, der Plan enthält Reisedaten.
5. **Prüfen:** `npm run plan:check -- <datei>` muss „In Ordnung“ melden.
6. **Übergeben:** Datei anhängen und kurz sagen: Tage, Orte, Budget gesamt mit den Annahmen, Preisniveau (€ bis €€€), was ungeklärt blieb, welche Orte keine Lage haben. Import in der App unter „Reise importieren“ oder in einer Reise unter „Plan importieren“.

Die Datei kennt den vorhandenen Plan in der App nicht. Bei einer Ergänzung nur die Tage und Angaben nennen, um die es geht.
