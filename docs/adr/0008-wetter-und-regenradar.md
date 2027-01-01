# 0008: Wetter von Open-Meteo, Regenradar von RainViewer

**Status:** angenommen, Dezember 2026

## Kontext

Auftrag 6 verlangt eine Wetterintegration, dazu kommt ein Regenradar auf der Karte. Es gibt noch kein Hosting mit Serverfunktionen, und es sollen keine Kosten oder Konten entstehen.

## Entscheidung

- **Vorhersage:** [Open-Meteo](https://open-meteo.com/en/terms). Ohne Schlüssel, frei für nicht kommerzielle Nutzung bis 10.000 Aufrufe am Tag, Daten unter CC BY 4.0, weltweit.
- **Regenradar:** [RainViewer](https://www.rainviewer.com/api.html). Ohne Schlüssel, frei für private Nutzung und Lehre mit Nennung. Deutschland, Dänemark, Norwegen und Schweden sind als Quellen genannt.
- Beide ruft der Browser direkt auf, nicht über eine eigene Route (`GET /api/weather` entfällt). Es gibt kein Geheimnis zu schützen, und die Aufrufgrenzen gelten je IP-Adresse.

MET Norway wurde nicht gewählt: Die Nutzungsbedingungen verlangen, dass sich die Anwendung im `User-Agent` ausweist, was aus dem Browser nicht geht.

## Folgen

- Open-Meteo erfährt IP-Adresse und auf etwa einen Kilometer gerundete Positionen der Stationen, auf Knopfdruck auch den Standort, nach dem ersten Mal bei jedem Öffnen der Übersicht. Namen und Reisedaten werden nicht übertragen. Serverprotokolle löscht der Dienst nach 90 Tagen.
- Die Vorhersage reicht 16 Tage. Liegt der Reisetag weiter weg, zeigt die Übersicht das heutige Wetter am Ort und sagt das dazu.
- Das Radar zeigt seit 2026 nur die letzten zwei Stunden, ohne Vorhersage, bis Zoomstufe 7 und mit einem Farbschema.
- Keiner der Dienste gibt eine Zusage zur Verfügbarkeit. Der letzte Wetterstand bleibt auf dem Gerät.
- Würde die App kommerziell genutzt, bräuchten beide Dienste einen Vertrag.
- Die Dienste stecken in `src/services/weather`. Das KI-Werkzeug `get_weather_forecast` (Auftrag 5) kann denselben Adapter nutzen.
