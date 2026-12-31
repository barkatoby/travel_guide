# Claude-Anbindung Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans.

**Goal:** Claude liest Reisen über einen eigenen Connector und legt bestätigungspflichtige Vorschläge ab.

**Architecture:** `/api/mcp` (zustandsloser MCP-Server) arbeitet mit dem OAuth-Token des Benutzers; Vorschläge im Importformat landen in `ai_action_proposals` und laufen durch die vorhandene Importvorschau. RLS und Trigger beschränken Tokens mit `client_id`.

**Tech Stack:** `@modelcontextprotocol/server` 2.x, Supabase OAuth 2.1, Next.js 16 Route Handler, pgTAP, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-31-claude-anbindung-design.md`

## Global Constraints

- Schichten `app > features > services > domain`. Oberfläche und Doku Deutsch, Bezeichner Englisch.
- Keine neuen Umgebungsvariablen, keine Kosten, kein Secret-Key.
- Connector-Adresse: `<origin>/api/mcp`. Erlaubte Rücksprungadressen: `https://claude.ai/api/mcp/auth_callback`, `https://claude.com/api/mcp/auth_callback`.
- Lesbar für verbundene Apps: `trips`, `trip_days`, `trip_places`, `places`, `sources`, `routes`, `route_stops`, `place_categories`, `ai_action_proposals`, eigene Zeile in `trip_members`.

## Review Focus

- Neue Tabelle später: Der Strukturtest muss fehlschlagen, bis sie gesperrt oder freigegeben ist.
- Claude schickt den gelesenen Plan unverändert zurück: keine Änderungen, kein Vorschlag.
- Ort ohne Lage-Quelle oder Einschätzung ohne Quelle: Export bleibt gültig.
- Antwort beim Übernehmen geht verloren: keine doppelte neue Reise (`newTripId` = Vorschlags-ID).
- Ein OAuth-Token direkt an Supabase (Schreiben, Funktionen, Speicher, Konto): abgelehnt oder dokumentiert.

---

### Task 1: Datenbankrechte

**Files:** Create `supabase/migrations/20261231160000_claude_connector.sql`, `supabase/tests/160_oauth_client.test.sql`
**Produces:** `private.is_oauth_client() returns boolean`; `ai_action_proposals.trip_id` nullable, `payload` höchstens 1,5 MB; Proposal-Payload `{plan, startDate, summary}`, `tool='propose_plan'`.

- [ ] pgTAP: mit `client_id` in den Claims liest der Owner `trips` (1 Zeile), aber `bookings`, `notes`, `expenses`, `profiles`, `storage.objects` (0); Insert/Update in `trips`, `create_trip`, `create_invitation` werfen `42501`; Vorschlag anlegen geht (auch ohne `trip_id`), bestätigen nicht; jede Tabelle in `public` hat den Trigger und ist freigegeben oder gesperrt. Ohne `client_id` unverändert.
- [ ] Migration: Trigger `a_block_oauth` je Tabelle (bei Vorschlägen nur update/delete), restriktive Leseregeln, Vorschlagsregeln mit `trip_id is null or in my_trip_ids()`.
- [ ] `npm run db:test`, Typen neu erzeugen, Commit.

### Task 2: Export im Importformat

**Files:** Create `src/domain/plan-export.ts`, `plan-export.test.ts`
**Produces:** `exportPlan(snapshot: Snapshot, tripId: string, categories): PlanExport | null` mit `{startDate: string | null, plan: {...}}`.

- [ ] Test: `parsePlanFile(JSON.stringify(plan))` gelingt; `buildImport` damit liefert `items: []`; Ort ohne Quelle hat `coordinates` statt `location`, Einschätzung ohne Quelle steht in `note`.
- [ ] Umsetzen, Commit.

### Task 3: MCP-Endpunkt

**Files:** Create `src/services/ai/{token.ts,tools.ts,server.ts}` + Tests, `src/app/api/mcp/route.ts`, `src/app/.well-known/oauth-protected-resource/[[...path]]/route.ts`; Modify `src/services/routing/api.ts`
**Produces:** `oauthClientId(token: string): string | null`; `createTravelServer(data: TravelData): McpServer`, `TravelData = { snapshot(): Promise<{snapshot, categories, roles}>, saveProposal(p): Promise<string> }`.

- [ ] Tests: ohne Token 401 mit `WWW-Authenticate: Bearer resource_metadata=…`; App-Sitzung ohne `client_id` 401; `signedInUser` lehnt `client_id` ab; Werkzeuge über `handler.fetch`: `tools/list` nennt drei, `propose_plan` speichert, lehnt ungültige Datei, fremde Reise, Viewer und „nichts geändert“ ab.
- [ ] Umsetzen, Commit.

### Task 4: Oberfläche

**Files:** Create `src/app/(app)/oauth/consent/page.tsx`, `src/features/assistant/{consent,proposals,connections}.tsx`, `src/services/data/{oauth,proposals}.ts`, `src/domain/oauth.ts` + Test; Modify `plan-import.tsx`, Seiten `/`, `/reisen`, Planung, Einstellungen.
**Produces:** `isAllowedRedirect(uri: string): boolean`; `PlanImport({tripId?, proposal?, onSaved?, onClose?})`.

- [ ] Test `isAllowedRedirect` (claude.ai ja, fremder Host, `http`, Teilstring nein).
- [ ] Umsetzen; Vorschläge: Ansehen, Übernehmen (Status `confirmed`, `executed`), Verwerfen (`rejected`). Commit.

### Task 5: Ende-zu-Ende, Sicherheit, Doku

- [ ] Lokal mit eingeschaltetem OAuth-Server: registrieren, zustimmen, Token tauschen, `/api/mcp` aufrufen, Vorschlag in der App übernehmen; direkte Angriffe mit dem Token.
- [ ] ADR 0021, `API_DESIGN.md`, Roadmap, Einrichtungsanleitung `docs/CLAUDE_ANBINDUNG.md`; `npm run check`; Sicherheitsreview; PR.
