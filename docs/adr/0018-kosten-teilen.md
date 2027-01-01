# 0018: Kosten teilen und abrechnen

Stand: angenommen (30.12.2026)

## Entscheidung

- Eine Rückzahlung ist eine gemeinsame Ausgabe mit `is_repayment` und einem Anteil beim Empfänger. Sie zählt in keiner Kostensumme.
- Anteile stehen als Betrag in der Währung der Ausgabe, bei Eingabe in Prozent zusätzlich der Prozentsatz.
- Das geplante Budget je Kategorie steht in `trips.budget_plan` (Euro, alle Personen, ganze Reise) und ersetzt, wenn gesetzt, `trips.budget`.
- Wer wem etwas schuldet, zeigt nur der Reiter „Budget“.
- Die App zeigt das Preisniveau des Plans wie bei Restaurants: € (unter 500 € je Person und Woche), €€, €€€ (über 1000 €). Claude plant auf 700 € hin.

## Grund

Wunsch des Auftraggebers. Rückzahlungen nutzen so Rechte, Abgleich, Währung und Kurs der Ausgaben mit.

## Folgen

- Die Datenbank prüft nicht, ob die Anteile den Betrag ergeben, weil jede Zeile einzeln abgeglichen wird. Die Abrechnung lässt unpassende Ausgaben weg und nennt sie.
- Nur Mitglieder mit Konto können zahlen und Anteile tragen.
- Nachtrag (01.01.2027): Bestätigte Buchungen mit Preis zählen im Budget als „gebucht, noch offen“. Eine gemeinsame Ausgabe kann über `expenses.booking_id` als Zahlung einer Buchung gelten und wird dann abgezogen, damit nichts doppelt zählt; in anderer Währung ersetzt sie die Buchung ganz. In die Abrechnung geht erst die Ausgabe ein, weil eine Buchung nicht sagt, wer bezahlt hat.
