# Kosten teilen, abrechnen und Plan gegen Ist

Stand: 30.12.2026, freigegeben.

## Absicht

Mitreisende teilen Ausgaben ähnlich wie bei Splitwise. Jeder trägt ein, was er bezahlt hat; die App rechnet laufend aus, wer wem etwas schuldet. Am Ende ist sichtbar, wofür Geld ausgegeben wurde und ob die Kalkulation zutraf.

## Ziele

- Aufteilen gleich, in Prozent oder in festen Beträgen, in der Währung der Rechnung.
- Abrechnung mit möglichst wenigen Überweisungen, in Euro.
- Rückzahlungen festhalten, auch teilweise und in anderer Währung.
- Geplantes Budget je Kategorie mit Ausgegeben und Abweichung.
- Das Budget je Kategorie füllt Claude beim Anlegen einer Reise vor (Importformat), es bleibt bearbeitbar.

## Nicht Teil

- Wer wem etwas schuldet, erscheint in keiner Übersicht, nur im Reiter „Budget“.
- Keine Personen ohne Konto, keine Überweisungen oder Zahlungsdienste, keine kostenpflichtigen Dienste.

## Randbedingungen

Rechte durch RLS (ADR 0003): gemeinsame Ausgaben und den Plan ändern nur Owner und Editor. Offline-first (ADR 0004). Beträge erscheinen in Euro (ADR 0012).

## Ansätze

| Frage         | Gewählt                                                 | Verworfen                                                                            |
| ------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Rückzahlungen | Ausgabe mit Kennzeichen `is_repayment` und einem Anteil | eigene Tabelle: eigene Rechte, eigener Abgleich, Währung und Kurs ein zweites Mal    |
| Plan          | Spalte `trips.budget_plan` (Kategorie → Euro)           | eigene Tabelle: mehr Abgleich, ohne Nutzen für acht feste Kategorien                 |
| Prozent       | Beträge speichern, Prozentsatz je Anteil dazu           | nur Beträge: die Eingabe wäre beim Bearbeiten weg; nur Prozent: Beträge gingen nicht |

## Festlegungen

- `trips.budget_plan`: z. B. `{"fuel": 400, "camping": 250}`, Euro, für alle Personen und die ganze Reise. Ist er gesetzt, ist seine Summe das geplante Budget, sonst `trips.budget`.
- Plan gegen Ist zählt gemeinsame Ausgaben. Private bleiben getrennt ausgewiesen.
- Die Beträge eines Anteils stehen in der Währung der Ausgabe. Prozente müssen 100 ergeben, Beträge den Rechnungsbetrag.
- Abrechnung: Wer bezahlt hat, bekommt die Summe der Anteile gut, jeder Anteil belastet seine Person. So geht die Rechnung immer auf.
- Nicht abgerechnet und als Hinweis genannt: Ausgaben ohne Kurs, ohne Aufteilung, ohne zahlende Person oder mit Anteilen, die nicht zum Betrag passen.
- Richtwerte (geändert von toby am 30.12.2026): Ziel 700 € je Person und Woche, unter 500 € günstig, über 1000 € teuer. Die App zeigt keine Richtbeträge, sondern das Preisniveau als € bis €€€.
- Der Import und der Skill für Claude entstehen im Import-Zweig; hier nur Spalte, Prüfung und Oberfläche.

## Dem Bauenden überlassen

Aufteilung der Komponenten und Texte.
