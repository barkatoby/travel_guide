# Verkehrsregeln je Land

## Ziel

Ein Tipp auf ein Land im Dashboard zeigt, was dort am Steuer gilt: Tempolimits innerorts und außerorts, Straßenseite, Vorfahrt, Maut, Parken und weitere Regeln. Unterwegs auch ohne Netz.

## Nicht Teil davon

Bußgelder, Werte für Gespanne und schwere Wohnmobile, automatische Aktualisierung.

## Wege

- **A (gewählt):** recherchierte Daten fest in der App, mit Quelle und Stand. Offline und kostenlos, muss nachgepflegt werden.
- **B:** live aus Wikipedia. Weltweit ohne Pflege, aber lückenhaft und unterwegs unsicher.
- **C:** Claude recherchiert je Reise. Passend, aber jedes Mal anzustoßen.

## Aufbau

- `src/domain/traffic-rules.ts`: Daten für Pkw in Europa, je Land ein Eintrag mit Quelle.
- `/laender/[code]`: Seite je Land, auch in der Offline-Ansicht. Länder ohne Eintrag sagen das offen.
- Dashboard: jedes Land der Reise ist antippbar, auch vor dem Besuch.

Quelle sind die Länderseiten des ADAC, abgerufen am 01.01.2027, in eigenen Worten. Wo die Quelle nichts nennt, bleibt das Feld leer und die Seite sagt das. Nichts wird ergänzt, was nicht belegt ist.
