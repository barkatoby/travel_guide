# Routenwahl Implementation Plan

**Spec:** ../specs/2026-12-30-routenwahl-schlechtwetter-design.md. Ausführung in einer Sitzung. Schlechtwetter folgt in einem eigenen Plan.

**Werte:** Profile `fast | eco | scenic`; Umweg höchstens 1,3-fache Fahrzeit; Sparsam rechnet auch mit 90 km/h; Kacheln Zoom 11 von OpenFreeMap.

**Review Focus:** Dienst für Kacheln oder Aussichtspunkte fällt aus (Route kommt trotzdem); Fahrzeugmaße gelten für jede Variante; alte gespeicherte Routen bleiben gültig; Highlight-Zwischenziel ohne Straße (Variante fällt weg); sehr lange Tage (Kachelzahl begrenzt).

1. **Fachregeln** `src/domain/route-profile.ts`, `scenery.ts`: `fuelEstimate`, `pickRoute`, `samplePath`; Tests. `routing.ts`: Profil und Highlights in Schlüssel und `dayDistances`.
2. **Server** `services/routing/scenery.ts` (Kacheln), `profile.ts` (Varianten), Aussichtspunkte über Geoapify, `/api/routes/calculate`; Tests mit ersetztem `fetch`.
3. **Daten** Migration `route_profile` (`trips`, `trip_days`, `routes.profile_info`), Typen, Sync, Umstellen von Tagen.
4. **Oberfläche** Piktogramme je Reise und Tag, Ergebniszeile; Browsertest; ADR 0015; Versuch mit echten Diensten.
