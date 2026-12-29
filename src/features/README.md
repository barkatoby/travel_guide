# Features

Ein Ordner je Fachmodul. Ein Feature enthält seine Oberfläche, Abläufe, Formulare und Tests. Es nutzt `services`, `domain`, `components` und `lib`, aber keine Routen aus `app`.

Andere Features importieren nur aus der `index.ts` eines Features, nicht aus dessen inneren Dateien. Ein Ordner, der nur `.gitkeep` enthält, ist noch nicht umgesetzt.

| Ordner           | Aufgabe                                         | Lastenheft | Auftrag |
| ---------------- | ----------------------------------------------- | ---------- | ------- |
| `auth`           | Anmeldung, Profil                               | 2          | 1, 2    |
| `trips`          | Reisen, Mitglieder, Einladungen, Vorlagen       | 2, 3.2     | 1, 2    |
| `dashboard`      | Startseite mit Übersichten                      | 3.1        | 2       |
| `places`         | POIs, Kategorien, Filter, persönliche Bewertung | 3.4        | 2       |
| `itinerary`      | Reisetage, Etappen, Stopps, Alternativen        | 3.5        | 2       |
| `accommodations` | Camping, Unterkünfte, Buchungen                 | 3.6        | 2       |
| `activities`     | Aktivitäten, Wanderungen, GPX                   | 3.7        | 2       |
| `map`            | Karte, Layer, Marker, Routenanzeige             | 3.3        | 3       |
| `offline`        | Sync-Status, Konflikte, Kartenpakete, Diagnose  | 5          | 4       |
| `assistant`      | KI-Chat, Recherche, Freigabe von Vorschlägen    | 4          | 5       |
| `budget`         | Ausgaben, Währungen, Auswertung                 | 3.8        | 2       |
| `journal`        | Tagebuch und Fotos                              | 3.9        | 2       |
