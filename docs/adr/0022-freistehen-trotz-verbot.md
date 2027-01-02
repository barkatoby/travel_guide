# 0022: Freistehplätze auch dort, wo Übernachten verboten ist

- Status: angenommen
- Datum: 2027-01-02

## Kontext

Das Lastenheft verlangt zum Freistehen landesspezifische, amtlich belegte Rechtsinformationen. Der Reiseblog-Agent empfiehlt nichts Verbotenes. Der Benutzer will mit dem Lagerfuchs auch Plätze sehen, an denen Übernachten verboten ist, mit einer Einschätzung des Risikos.

## Entscheidung

- Nur das Übernachtungsverbot schließt nicht aus. Der Eintrag nennt Rechtslage, Bußgeld und Sicherheit der Nacht.
- Ausgeschlossen bleiben Schutzgebiete, Privatgrund mit Verbotsschild, gesperrte Wege, verbotenes Fahren abseits von Wegen und Feuer bei Feuerverbot.
- Orte tragen `places.wild_spot`.

## Nachmessen

- `scripts/measure-spots.mjs` misst getrennt vom Agenten, damit dieser keine Shell braucht.
- Dienste ohne Kosten: Geoapify (Gebäude), Valhalla (Wege), Kartverket (Neigung, Gelände, Wasser, nur Norwegen). Overpass war nicht erreichbar, die Nutzungsbedingungen von OpenFreeMap verbieten das automatische Auslesen.
- Bis 5° gilt ein Platz als eben, bis 8° mit Keilen, darüber wird er entfernt. Schutzgebiete und Wegbreite werden nicht gemessen.

## Folgen

Wer einen solchen Platz nutzt, riskiert ein Bußgeld oder eine Vertreibung. Die App zeigt die Rechtslage in der Einschätzung, sie prüft sie nicht.
