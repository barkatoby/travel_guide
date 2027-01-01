# Programm im Tagesplan und Tankstopps

## Ziel

Der Tagesplan zeigt, was an einem Tag geplant ist, und wann nach der Route getankt werden sollte.

## Ansätze

1. Kilometerpunkt je Tag berechnen, Tankstellen erst auf Knopfdruck suchen (gewählt). Rechnet offline, ändert die Route nicht.
2. Die App trägt selbst eine Tankstelle als Zwischenstopp ein. Ändert die Route ungefragt und braucht mehr Anfragen.
3. Nur die Restreichweite je Tag zeigen. Beantwortet nicht, wo getankt werden kann.

## Regeln

- Programm: Notiz des Tages, dazu Aktivitäten und Buchungen nach Zuordnung zum Tag, sonst nach Datum; stornierte fehlen.
- Der Verbrauch steht beim Fahrzeug; die Tankgröße kommt beim bekannten Modell vom Hersteller, sonst aus dem Fahrzeug. Beides wandert als Kopie an die Reise.
- Die Reise beginnt mit vollem Tank. Getankt wird spätestens bei einem Viertel Rest und immer voll.
- Gefahrene Tage zählen mit ihren gefahrenen Kilometern.
- Tankstellen: vorhandene Ortssuche (Geoapify), 25 km um den Punkt, nur mit Netz.

## Nicht enthalten

Spritpreise, Öffnungszeiten, von Hand erfasste Tankfüllungen.
