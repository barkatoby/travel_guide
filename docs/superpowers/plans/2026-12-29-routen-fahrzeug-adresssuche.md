# Routen, Fahrzeugprofil und Adresssuche: Umsetzungsplan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Schritte als Checkboxen.

**Ziel:** Straßenrouten je Reisetag nach Fahrzeugmaßen und Ortssuche per Name oder Adresse.

**Aufbau:** Reine Regeln in `src/domain`, Anbieter nur in `src/services/routing` (Server), zwei Route Handler, Ergebnisse über den bestehenden Abgleich in `routes`.

**Entwurf:** `docs/superpowers/specs/2026-12-29-routen-adresssuche-design.md`

## Vorgaben

- Höhe = max(Fahrzeug + Dachaufbau, Anhänger) + 0,10 m; Breite = max; Anhänger: Höchsttempo (Vorgabe 80 km/h). Länge fließt nicht ein.
- Valhalla `valhalla1.openstreetmap.de`: nacheinander, mindestens 1,1 s Abstand, `X-Client-Id`.
- `GEOAPIFY_API_KEY` nur auf dem Server.
- Berechnet: `calculation_source = 'valhalla'`, Tagesroute hat die ID des Reisetags.
- Nie Luftlinie und Straße unmarkiert mischen; veraltete Routen nie zeigen.
- Kein Code setzt ein Land oder eine Reise voraus.

## Review Focus

- Fahrzeug ändert sich: alle Routen der Reise gelten als veraltet und werden neu berechnet.
- Server antwortet 429 oder gar nicht: kein Dauerfeuer, Luftlinie bleibt.
- Betrachter: berechnet und schreibt nichts.
- Tag mit zweimal demselben Ort oder nur einer Position: keine Route, kein Fehler.
- Komma statt Punkt bei Maßen (2,85).

## Aufgaben

### 1: Datenbank

**Dateien:** neue Migration `supabase/migrations/20261229200000_routing.sql`, `supabase/tests/090_routing.test.sql`, `database.types.ts`, `local-db/db.ts` (Version 4, `vehicles`), `sync/engine.ts`.
**Liefert:** `vehicles(id, owner_id, name, height_m, width_m, length_m, roof_height_m, trailer_height_m, trailer_width_m, trailer_length_m, trailer_max_speed_kmh)`; `trips.vehicle jsonb`; `trip_days.avoid_ferries`, `use_unpaved`; `routes.has_ferry`, `input_key`.

- [ ] Tests: nur der Besitzer sieht und ändert sein Fahrzeug; Betrachter ändert `avoid_ferries` nicht
- [ ] Migration, `npm run db:test`, Commit

### 2: Fachregeln

**Dateien:** `src/domain/vehicle.ts`, `src/domain/routing.ts`, `overview.ts` (verworfene Orte), Tests daneben.
**Liefert:** `tripVehicle(v): TripVehicle`, `routeKey(points, options)`, `simplify(path, toleranceM)`, `decodePolyline6(text)`, `dayRoutes(legs, days, routes, vehicle)`.

- [ ] Tests, Umsetzung, Commit

### 3: Server

**Dateien:** `src/services/routing/{valhalla,geoapify,session}.ts`, `src/app/api/routes/calculate/route.ts`, `src/app/api/geocode/route.ts`, `.env.example`.
**Liefert:** `POST /api/routes/calculate` `{points, avoidFerries, height?, width?, topSpeed?}` → `{data:{path, distanceM, durationS, hasFerry}}`; `GET /api/geocode?text=` → `{data: Hit[]}`.

- [ ] Tests mit nachgestellter Antwort: 401, 400, 429, 503, Erfolg; Umsetzung, Commit

### 4: Fahrzeuge in der Oberfläche

**Dateien:** `src/services/data/vehicles.ts`, `src/features/settings/vehicles-section.tsx`, Auswahl in `trip-overview.tsx`, Schema in `domain/forms.ts`.

- [ ] Umsetzung, Commit

### 5: Berechnen und Anzeigen

**Dateien:** `src/services/data/route-calculation.ts`, `use-routes.ts`, `map-data.ts`, `trip-dashboard.tsx`, `day-plan.tsx`, `map-screen.tsx`, `offline-maps.ts`, `coverage.ts`.

- [ ] Tests für Linienauswahl und `tripLegs`, Umsetzung, Commit

### 6: Adresssuche

**Dateien:** `src/features/places/address-search.tsx`, `place-fields.tsx`.

- [ ] Umsetzung, Commit

### 7: Abschluss

**Dateien:** `tests/e2e/routing.spec.ts` (abgefangene Anfragen), `docs/adr/0011-routing-und-adresssuche.md`, `KARTEN.md`, `API_DESIGN.md`, `DATA_MODEL.md`, `DEVELOPMENT_ROADMAP.md`.

- [ ] Browsertest, `npm run check`, Gegenprüfung des Zweigs, PR 14 aktualisieren

## Offen

Schotter-Alternative: wartet auf tobys Wahl (Karte im Thread); `shortest` wird dann ergänzt.
