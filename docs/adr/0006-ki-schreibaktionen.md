# 0006: KI schreibt nur über bestätigte Vorschläge

**Status:** angenommen, Dezember 2026

## Kontext

Schreibende KI-Aktionen brauchen eine Freigabe. Eine Anweisung im Prompt reicht nicht, denn Texte aus dem Web können das Modell beeinflussen.

## Entscheidung

- Ein schreibendes Werkzeug ändert keine Reisedaten. Es speichert einen Vorschlag mit Aktion, geprüften Parametern, Basisversion und Ablaufzeit.
- Die Oberfläche zeigt, was sich ändern würde. Erst der Klick des Benutzers ruft den Endpunkt zum Bestätigen auf. Claude hat dafür kein Werkzeug.
- Der Server führt genau die gespeicherten Parameter aus, einmalig und mit den Rechten des Benutzers. Hat sich der Datensatz inzwischen geändert, wird der Vorschlag nicht ausgeführt.
- Inhalte der KI tragen Herkunft und Prüfstatus. Auf „verifiziert“ setzt nur ein Benutzer.
- An Claude gehen nur die Daten, die ein Werkzeug für die Anfrage liefert. Private Notizen, Buchungsnummern und Daten anderer Mitglieder bleiben außen vor. Die App weist auf die Übertragung hin.

## Folgen

Jede Änderung kostet einen Klick mehr. Dafür kann auch ein manipuliertes Modell keine Daten ändern. Ein Test belegt das für jedes schreibende Werkzeug.
