# 0014: Gefahrene Etappen aus besuchten Orten

- Status: angenommen
- Datum: 2026-12-29

## Kontext

Das Lastenheft verlangt, geplante und tatsächliche Etappen zu vergleichen und die gefahrenen Routen auf der Karte zu zeigen (3.3, 3.5). Eine Web-App bekommt den Standort nur, solange sie sichtbar ist ([Geolocation API](https://www.w3.org/TR/geolocation/)); bei gesperrtem iPhone kann sie nichts mitschneiden. Kosten sollen nicht entstehen.

## Entscheidung

Je Reisetag wird festgehalten, an welchen Orten man war. Vorgeschlagen wird alles Geplante zum Abhaken, spontane Orte lassen sich ergänzen. Daraus entsteht die Straßenroute wie bei der Planung (ADR 0011).

- Gespeichert in den vorhandenen Tabellen: eine Zeile in `routes` mit `kind = 'actual'`, ihre Kennung aus der des Tages abgeleitet, die Orte in `route_stops`. Keine Migration.
- Neu gesuchte Orte kommen in die Reise. Besuchte Orte außer dem Start erhalten den Status „Besucht“.

## Nicht gewählt

- GPX-Datei je Tag aus einer zweiten App: genaue Spur, aber man muss jeden Morgen daran denken. Kann später dazukommen.
- Aufzeichnung in der App: auf dem iPhone nicht verlässlich.

## Folgen

- Die gefahrene Strecke ist aus den Orten berechnet. Umwege dazwischen fehlen.
- Eine Aufzeichnung gehört zum Datum. „Umstellen“ verschiebt sie nicht mit dem Plan.
- Löschen der Aufzeichnung setzt den Status „Besucht“ nicht zurück.
- Duplizierte Reisen übernehmen nichts Gefahrenes.
