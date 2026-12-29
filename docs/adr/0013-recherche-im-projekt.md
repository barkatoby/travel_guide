# 0013: Orte aus OpenStreetMap, Recherche außerhalb der App

- Status: angenommen
- Datum: 2026-12-29

## Kontext

Beim Planen sollen Orte in der Nähe auffindbar sein, mit Bewertungen aus Portalen und Reiseblogs. Vorgabe: keine Kosten. Google verlangt ein Abrechnungskonto und erlaubt für Kunden im EWR keine Places-Inhalte auf fremden Karten, park4night hat keine öffentliche Schnittstelle, Booking und GetYourGuide geben Daten nur an große oder vertragliche Partner. Eine KI-Recherche aus der App braucht einen bezahlten API-Schlüssel (Stand 29.12.2026).

## Entscheidung

- Orte kommen aus OpenStreetMap über Geoapify Places (kostenloser Tarif, Speichern erlaubt).
- Portale werden nur verlinkt. Die App speichert keine Bewertungen von ihnen. park4night erhält keinen Link, weil seine Bedingungen dafür eine Erlaubnis verlangen.
- Reiseblogs wertet Claude im Projekt aus. Das Ergebnis kommt als Datei in die App und wird nach Vorschau bestätigt (ADR 0006).

## Folgen

- Abweichung vom Lastenheft 4.1: Die Recherche läuft vorerst nicht in der App. Auftrag 5 kann dasselbe Ergebnisformat verwenden.
- Ergebnisdateien enthalten Orte einer Reise und gehören nicht ins öffentliche Repository.
- Verlässlichkeit wird als Zahl gespeichert (80, 50, 20) und in drei Stufen gezeigt.
