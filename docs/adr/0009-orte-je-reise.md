# 0009: Jeder Ort gehört zu höchstens einer Reise

Stand: angenommen (29.12.2026)

## Entscheidung

Ein Ort wird mit höchstens einer Reise verknüpft. Wer ihn in eine weitere Reise übernimmt oder eine Reise dupliziert, erhält eine Kopie samt Übernachtungsangaben, Quellen und den eigenen persönlichen Angaben.

Die Zugehörigkeit steht in `private.place_homes` und bleibt bestehen, wenn der Ort aus der Reise genommen wird. Selbst angelegte Orte sieht man nur, solange sie zu keiner Reise gehören oder man Mitglied ihrer Reise ist. Beim Löschen einer Reise werden die Orte der verbleibenden Mitglieder wieder frei.

## Grund

Der Zugriff auf Reisedaten soll an der Mitgliedschaft hängen und mit ihr enden. Bei einem Ort, den sich mehrere Reisen teilen, lässt sich das nicht sicherstellen.

## Folgen

- Änderungen an einem Ort wirken nur in seiner Reise.
- Die Gesamtliste der Orte kann denselben Ort mehrfach zeigen, je Reise einmal.
- Die Datenbank erzwingt die Regel (`place_in_other_trip`), die App legt die Kopie auf dem Gerät an und funktioniert damit auch offline.
