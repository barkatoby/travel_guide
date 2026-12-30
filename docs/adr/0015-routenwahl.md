# 0015: Sparsame und schöne Routen aus mehreren Varianten

- Status: angenommen
- Datum: 2026-12-30

## Kontext

Eine Route soll wahlweise schnell, sparsam oder schön sein, ohne Kosten. Valhalla (ADR 0011) kennt für Autos weder „sparsam“ noch „schön“.

## Entscheidung

Die App holt mehrere Varianten und wählt selbst. Keine darf mehr als 30 % länger dauern als die schnellste.

- **Sparsam:** schnellste, höchstens 90 km/h, weniger Autobahn und kürzeste Strecke; gewählt wird der geringste geschätzte Verbrauch aus Strecke und Durchschnittstempo.
- **Schön:** schnellste, ohne Autobahn und Maut, kürzeste, dazu eine über bis zu zwei vorgemerkte Ziele am Weg. Bewertet werden Anteil am Wasser und im Wald (Vektorkacheln von OpenFreeMap), Schotter, Aussichtspunkte (Geoapify) und eigene Highlights.
- Standard je Reise (`trips.route_profile`), je Tag änderbar (`trip_days.route_profile`), die Begründung liegt in `routes.profile_info`.

## Folgen

- Beides sind Schätzungen. Steigungen zählen beim Verbrauch nicht, Panorama zeigt sich nur an Aussichtspunkten.
- Ein schöner Tag braucht rund zehn Sekunden und bis zu acht Anfragen an den Routendienst.
- Fällt Kartenquelle oder Ortssuche aus, kommt trotzdem eine Route, mit Hinweis.
- Die Schotter-Alternative gibt es nur noch bei „Schnell“.
- Gefahrene Etappen werden weiter als schnellste Route gerechnet. Duplizierte Reisen übernehmen die Wahl nicht.
