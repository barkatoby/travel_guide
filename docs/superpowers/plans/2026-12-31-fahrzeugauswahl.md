# Fahrzeugauswahl Implementation Plan

**Goal:** Modellliste in den Einstellungen und Seite mit Fahrzeuginformationen.

**Spec:** docs/superpowers/specs/2026-12-31-fahrzeugauswahl-design.md

**Ausführung:** im Thread, Aufgabe für Aufgabe, Test zuerst.

- [ ] 1. Migration `vehicles`: `model text`, `tyre_size text`, `tyre_front_bar`, `tyre_rear_bar numeric(3,2)` (0,5 bis 6); Typen; pgTAP in `090_routing.test.sql`.
- [ ] 2. `src/domain/vehicle-models.ts`: Katalog `VEHICLE_MODELS`, `vehicleModel(key)`, `TERRAIN_PRESSURES`; `vehicleSchema` um die vier Felder erweitern (unbekanntes Modell wird abgelehnt). Tests in `src/domain`.
- [ ] 3. Dropdown in `vehicles-section.tsx`, Link zur Seite.
- [ ] 4. Seite `/fahrzeug` (`features/vehicle/vehicle-info.tsx`), auch im Offline-Router.
- [ ] 5. E2E in `routing.spec.ts`, DATA_MODEL ergänzen, `npm run check`.

**Review Focus:** Modell gewählt und Maße danach geändert (eigene Werte bleiben); Wechsel zurück auf „Eigenes Fahrzeug“ (Werte bleiben, Angaben verschwinden); Seite ohne Fahrzeug; offline; Druck mit Komma.
