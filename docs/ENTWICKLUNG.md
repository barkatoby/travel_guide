# Entwicklungsleitfaden

## Einrichtung

1. Node.js 22.12 oder neuer installieren (`.nvmrc` nennt die Hauptversion).
2. `npm ci` ausführen.
3. `npm run dev` starten.

Für die Datenbank braucht es Docker, die Befehle stehen in [supabase/README.md](../supabase/README.md).

Die App braucht zwei Variablen, ihre Namen stehen in `.env.example`. Die Werte gehören nach `.env.local`, das Git ignoriert. Für die lokale Datenbank: `npx supabase start`, dann `npx supabase status`. Ohne die Variablen zeigt die App nur einen Hinweis.

Lädt Docker die Supabase-Images nicht aus der Standard-Registry, hilft `SUPABASE_INTERNAL_IMAGE_REGISTRY=docker.io`.

Bei einem gehosteten Supabase-Projekt muss unter Authentication → URL Configuration die Adresse der App eingetragen sein, sonst führen die Links aus den E-Mails ins Leere. Für `/neues-passwort` braucht es zusätzlich einen Eintrag bei den Redirect URLs.

## Wohin gehört neuer Code?

| Ich schreibe ...                                | Ort                      |
| ----------------------------------------------- | ------------------------ |
| eine Seite, ein Layout oder einen API-Endpunkt  | `src/app/`               |
| Oberfläche und Abläufe eines Fachmoduls         | `src/features/<modul>/`  |
| den Zugriff auf ein externes System             | `src/services/<system>/` |
| eine Fachregel, die ohne Framework auskommt     | `src/domain/`            |
| einen fachfreien UI-Baustein                    | `src/components/`        |
| eine Tabelle, eine Policy oder eine DB-Funktion | `supabase/migrations/`   |

Seiten in `src/app/` bleiben dünn: Sie laden ein Feature und geben Parameter weiter.

## Tests

- **Unit-Tests** liegen neben dem Code als `*.test.ts` und laufen mit `npm test`.
- **Integrationstests** liegen in `tests/integration/` und laufen im selben Befehl.
- **Datenbanktests** für RLS liegen in `supabase/tests/` und laufen mit `npm run db:test`.
- **End-to-End-Tests** liegen in `tests/e2e/` und laufen mit `npm run test:e2e` gegen die vollständige lokale Umgebung (`npx supabase start`). Sie legen erfundene Konten an und verweigern jede andere Datenbank. Sie prüfen Desktop- und iPhone-Maße in Chromium; Safari auf einem echten Gerät ersetzt das nicht.

Zu jeder Rechteprüfung gehört auch der verbotene Fall: Ein Test, der nur den erlaubten Zugriff zeigt, reicht nicht.

## Branches und Commits

- `main` enthält nur geprüfte Stände. Gearbeitet wird in einem Branch je Auftrag, übernommen wird per Pull Request.
- Vor jedem Push läuft `npm run check`.
- Migrationen, die bereits auf `main` sind, werden nicht mehr geändert, sondern durch eine neue Migration ergänzt.

## shadcn/ui

`components.json` legt Stil und Pfade fest. Komponenten holt `npx shadcn add <name>` nach `src/components/ui/`. Danach `npm run format` ausführen. Die Komponenten gehören dann zum Projektcode und dürfen angepasst werden. Es werden nur Komponenten geholt, die eine Oberfläche tatsächlich nutzt. Die Pakete `@base-ui/react`, `class-variance-authority` und `lucide-react` sind dafür bereits installiert, weil `shadcn add` sie voraussetzt und nicht selbst nachlädt.

## Eine Entscheidung festhalten

Neue Datei `docs/adr/NNNN-kurzer-titel.md` mit Status, Kontext, Entscheidung und Folgen anlegen und im [ADR-Verzeichnis](adr/README.md) eintragen.
