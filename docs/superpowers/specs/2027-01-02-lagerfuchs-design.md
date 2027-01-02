# Lagerfuchs: Freistehplätze finden

Stand 02.01.2027, freigegeben (Reichweite: nur das Übernachtungsverbot).

## Ziel

Ein zweiter Recherche-Agent findet auf einer Reise die besten Freistehplätze für ein großes Allradfahrzeug. Die Reiseplanung verwendet seine Ergebnisse, „Entdecken“ zeigt sie unter dem Filter „Freistehen“.

## Bewertet wird

Ruhe, Privatsphäre, Aussicht, Nähe zum Wasser, halbwegs ebener Untergrund (wichtig), Feuerstelle (erwünscht, nie bei Feuer- oder Grillverbot), Zufahrt mit Kratzgefahr (Hinweis, Platz bleibt in der Liste), Sicherheit der Nacht.

## Reichweite

- Ein Übernachtungsverbot (Land, Region, Gemeinde, Parkplatzschild) schließt einen Platz nicht aus. Er trägt Rechtslage, Bußgeld und eine Einschätzung, wie wahrscheinlich Anwohner oder Polizei stören.
- Ausgeschlossen bleiben: Schutzgebiete, Privatgrund mit Verbotsschild oder Schranke, gesperrte Wege, Fahren abseits von Wegen, wo es verboten ist, und Feuer bei Feuerverbot.

## Nicht

Kein Dienst mit Kosten, keine KI in der App, keine Auswertung von park4night. Was sich aus der Ferne nicht belegen lässt, steht als „vor Ort prüfen“ da.

## Ansätze zur Kennzeichnung in der App

1. Eigenes Feld `wild_spot` am Ort (gewählt): klar filterbar, kleine Migration.
2. Neue Art in `activity_kind`: ein Übernachtungsplatz ist keine Aktivität und stünde in deren Auswahlliste.
3. Aus dem Text der Einschätzung erraten: ohne Migration, aber unzuverlässig.

Die Merkmale stehen in fester Reihenfolge in der Einschätzung (`summary`), nicht in eigenen Spalten.
