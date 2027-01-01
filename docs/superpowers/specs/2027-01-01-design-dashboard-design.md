# Gestaltung, Bedienung und Reise-Dashboard

## Ziel

Die Funktionen bleiben. Die App soll ansprechender und dunkel werden, beim
Öffnen ein Reise-Dashboard zeigen und Ansehen von Bearbeiten trennen. Freigegeben
an gezeichneten Handy-Beispielen am 01.01.2027.

## Nicht Teil

Neue Daten, Tabellen oder Dienste. Ein dunkler Kartenstil (die Karte bleibt beim
bisherigen Anbieterstil).

## Ansätze

1. **Dashboard neu, „Heute“ eigene Seite, übrige Seiten umbauen** (gewählt):
   entspricht den Bildern, Daten und Dienste bleiben.
2. Nur Farben und Schrift tauschen: schnell, löst die langen Seiten nicht.
3. Dashboard anstelle von „Heute“: eine Leiste mit fünf Knöpfen bliebe, der
   Benutzer wollte das Dashboard aber zusätzlich davor.

## Entscheidungen

- Farbschema „Polarnacht“, nur dunkel. Überschriften in Bricolage Grotesque.
- Leiste: Dashboard (`/`), Heute (`/heute`), Tagesplan, Karte, Orte, Mehr.
- Dashboard: Kopfbild (Titelbild der Reise, sonst gezeichnete Palmen), Tage bis
  zur Abfahrt oder verbleibende Tage mit heute, gefahrene Kilometer, heutige
  Etappe mit Wetter, Übernachtung und nächstem Termin, Karte, Länder,
  Zeitstrahl, Kosten, Buchungen, Packliste, offene Punkte, Wetter, Links zu
  Entdecken, Fahrzeug und Journal. Jede Kachel führt in ihren Bereich.
- Gefahren: abgehakte Etappen zählen mit ihrer Länge, sonst die geplante Länge
  vergangener Tage.
- Länder: die der Reise und ihrer Orte. Bereist ist ein Land, wenn ein Ort darin
  zu einem vergangenen Tag gehört.
- Die Packliste erscheint nicht mehr, wenn alles abgehakt ist.
- Tagesplan: kompakte Liste; ein Tag öffnet sich zum Ansehen, „Bearbeiten“
  zeigt die Bearbeitungsknöpfe. Abhaken, wo man war, geht ohne Bearbeiten.
- Orte: Suche und Liste zuerst; Filter hinter „Filter“, Import, Export,
  Umkreissuche und Übernahme vorhandener Orte hinter „Weitere Aktionen“.
- Karte: Karte zuerst und groß; Reise, Umkreis und Ebenen hinter „Filter“.
