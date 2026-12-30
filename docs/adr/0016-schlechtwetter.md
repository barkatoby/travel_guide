# 0016: Plan B bei schlechtem Wetter

- Status: angenommen
- Datum: 2026-12-30

## Entscheidung

Schlecht ist ein Tag ab 5 mm Niederschlag, bei Gewitter oder Böen ab 17 m/s, gemessen an der Vorhersage (ADR 0008) am letzten Ort des Tages. Dann sucht die App bis zu drei Ziele drinnen (Museum, Aquarium, Therme und Sauna) im Umkreis von 25 km über Geoapify. Erst ein Antippen legt den Ort an und hält ihn als Plan B fest (`trip_days.rain_place_id`). Plan B lässt sich auch von Hand wählen.

## Folgen

- Die Vorhersage reicht 16 Tage, weiter voraus gibt es keine Vorschläge.
- Ob ein Ziel wirklich überdacht und geöffnet ist, sagen die Daten nicht sicher.
- Route und Stopps ändern sich nicht von selbst. Duplizierte Reisen übernehmen Plan B nicht.
