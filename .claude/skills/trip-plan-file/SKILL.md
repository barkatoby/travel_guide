---
name: trip-plan-file
description: Eine mit dem Benutzer geplante Route oder Reise als Importdatei für die App schreiben. Verwenden, wenn ein Reiseplan oder eine Route in die App übernommen, exportiert oder als Datei ausgegeben werden soll.
---

# Reiseplan als Importdatei

Format und Regeln: `docs/IMPORTFORMAT.md`, Beispiel: `tests/fixtures/plan-example.json`.

1. **Planen** nach `.claude/skills/route-planning/SKILL.md`. Fehlen Gebiet, Zahl der Tage oder höchste Fahrzeit, nachfragen.
2. **Orte recherchieren** nach den Regeln in `.claude/agents/reiseblog-auswerter.md` und `.claude/skills/travel-research/SKILL.md`. Orte aus einer Recherche-Datei unverändert übernehmen und je eine `ref` ergänzen. Koordinaten nur mit gelesener Quelle, nie aus dem Gedächtnis.
3. **Schreiben** nach `/mnt/project-files/reiseplaene/<thema>-<JJJJ-MM-TT>.json`, ohne diesen Ordner nach `privat/reiseplaene/`. Nie in eine versionierte Datei: Das Repository ist öffentlich, der Plan enthält Reisedaten.
4. **Prüfen:** `npm run plan:check -- <datei>` muss „In Ordnung“ melden.
5. **Übergeben:** Datei anhängen und kurz sagen: Tage, Orte, was ungeklärt blieb, welche Orte keine Lage haben. Import in der App unter „Reise importieren“ oder in einer Reise unter „Plan importieren“.

Die Datei kennt den vorhandenen Plan in der App nicht. Bei einer Ergänzung nur die Tage und Angaben nennen, um die es geht.
