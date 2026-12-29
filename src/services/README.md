# Services

Ein Ordner je externem System oder technischer Aufgabe. Services kennen weder Oberfläche noch Features. Ein Ordner, der nur `.gitkeep` enthält, ist noch nicht umgesetzt.

| Ordner     | Aufgabe                                                  | Läuft auf  | Auftrag |
| ---------- | -------------------------------------------------------- | ---------- | ------- |
| `supabase` | Clients für Browser und Server, erzeugte Datenbanktypen  | beiden     | 1       |
| `data`     | Repositories, der einzige Datenzugang der Features       | Browser    | 1, 4    |
| `local-db` | Dexie-Schema und lokale Umsetzung der Repositories       | Browser    | 4       |
| `sync`     | Warteschlange, Abgleich, Konflikterkennung               | Browser    | 4       |
| `maps`     | Kartenadapter, Kartenquellen, Speicher für Kartenpakete  | Browser    | 3, 4    |
| `routing`  | Adapter für Strecken und Fahrzeiten, Anbieter noch offen | Server     | 3       |
| `weather`  | Wettervorhersage und Regenradar (ADR 0008)               | Browser    | 6       |
| `ai`       | Claude API, Werkzeuge, Vorschläge                        | nur Server | 5       |

Module, die nur auf dem Server laufen dürfen, beginnen mit `import "server-only"`.
