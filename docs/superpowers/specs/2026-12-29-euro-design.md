# Alle Beträge in Euro

Stand: freigegeben am 29.12.2026 (Ansatz A).

## Ziel

Die App zeigt jeden Geldbetrag in Euro. Wer in einer anderen Währung zahlt, tippt den gezahlten Betrag ein und sieht den Eurobetrag mit dem Original in Klammern, zum Beispiel „23,52 € (250,00 NOK)“.

## Ansätze

- **A (gewählt):** Die App holt den Referenzkurs der Europäischen Zentralbank zum Ausgabedatum. Kostenlos, ohne Schlüssel, überschreibbar.
- **B:** Nur fest auf Euro, Kurse weiter von Hand. Kleiner, aber jede Fremdwährung braucht Handarbeit.

## Regeln

- Reisewährung und Standardwährung entfallen in der Oberfläche, Budgets sind in Euro. Die Spalten bleiben, neu geschrieben wird `EUR`. In der gehosteten Datenbank gab es am 29.12.2026 keine Reisen und Ausgaben, eine Umrechnung des Bestands ist nicht nötig.
- Ausgaben: `exchange_rate` ist der Wert einer Einheit in Euro. Leer gelassen, füllt die App ihn beim Speichern. Ändern sich Währung oder Datum, wird er neu geholt, außer der Kurs wurde selbst geändert.
- Ohne Netz gilt der zuletzt auf dem Gerät geladene Kurs der Währung. Gibt es keinen, bleibt die Ausgabe ohne Kurs und wird nachgetragen, sobald das Budget mit Netz geöffnet wird.
- Buchungen haben keinen gespeicherten Kurs. Angezeigt wird der aktuelle Kurs, mit „ca.“.
- Führt die Zentralbank eine Währung nicht, steht der Originalbetrag da, und der Kurs lässt sich von Hand eintragen.
- Freitexte wie Preisangaben an Orten bleiben unverändert.
- Der Browser fragt die eigene Route `/api/rates` (nur angemeldet). An die Zentralbank gehen nur Währung und Datum.

## Nicht enthalten

Keine Migration, keine neue Version der lokalen Datenbank, keine Änderung an den Schutz-Headern.
