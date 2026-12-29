# Datenbank

- `migrations/`: Schemaänderungen in zeitlicher Reihenfolge, angelegt mit der Supabase CLI
- `tests/`: Tests für Rechte und Datenbankfunktionen

Grundlage ist das [Datenmodell](../docs/DATA_MODEL.md).

## Befehle

Die lokale Datenbank braucht Docker.

| Befehl             | Wirkung                                             |
| ------------------ | --------------------------------------------------- |
| `npm run db:start` | Lokale Datenbank starten                            |
| `npm run db:test`  | Migrationen neu einspielen und alle Tests ausführen |
| `npm run db:types` | TypeScript-Typen neu erzeugen                       |

`npm run db:test` leert die lokale Datenbank. Die Testhilfen in `tests/000_setup.sql` gehören nie in eine echte Datenbank.
