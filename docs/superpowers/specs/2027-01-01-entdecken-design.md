# Entwurf: Entdecken (Sehenswertes und Aktivitäten)

Stand: 2027-01-01. Nachfolger von „Sehenswürdigkeiten“. Rückmeldung zur ersten Fassung: übersichtlicher, auch Wanderungen und Aktivitäten, Filter nach Kategorie und Bewertung, Sterne, weiterführende Links erst im Eintrag. Aufbau als Handy-Bild bestätigt.

## Wege für die Sterne

1. Nur selbst vergebene Sterne: vor der Reise bliebe fast alles unbewertet.
2. **Gewählt:** Einschätzung von Claude zu recherchierten Einträgen (mit Text und Quellen) und eigene Sterne, die Vorrang haben.
3. Portale: Foursquare nur gegen Geld, Tripadvisor nur anfangs frei und ohne Speichern. Verworfen.

## Verhalten

- Liste: Bild, Name, Art, Abstand zur Strecke, Sterne mit Herkunft. Filter: Kategorie, Sterne, Abstand, Reisetag.
- Kategorien: Sehenswert, Wandern, Kajak & Wasser, Reiten, Tiere, Sonstiges.
- Detailansicht nach Antippen: Fotos, Einschätzung mit Quellen, Sterne vergeben, zum Tag hinzufügen, Karte, Fahrweg, Links.
- Inhalt: gespeicherte Ziele, Aktivitäten der Reise und Funde der Suche. Die Suche (Geoapify) liefert nur Sehenswertes: Kajak, Reiten und Wanderungen kennt sie nicht brauchbar. Diese kommen aus der Recherche (Import) und aus „Aktivitäten“.
- „Deine Wertung“ ist je Person (`place_user_data`, wie bisher privat).

## Daten

Migration: `places.research_rating` (1 bis 5, nur mit Einschätzung) und `places.activity_kind`. Recherche- und Reiseplan-Datei bekommen die freiwilligen Felder `rating` und `activity`.

## Schritte

1. Domäne: Kategorien, Sterne, Filter, Reihenfolge.
2. Migration, Typen, Import und Export.
3. Liste und Detailansicht.
4. Tests, Browsertest, Bild.
