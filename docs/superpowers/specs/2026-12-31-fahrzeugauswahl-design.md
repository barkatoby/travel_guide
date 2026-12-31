# Fahrzeugauswahl und Fahrzeugseite: Entwurf

Stand: 31.12.2026, freigegeben im Projekt-Thread.

## Ziel

Beim Anlegen eines Fahrzeugs ein Modell aus einer Liste wählen und dessen Herstellerangaben übernehmen. Eine eigene Seite zeigt diese Angaben, dazu Reifen und Luftdruck je Untergrund.

## Ansätze

1. Nur Maße in die vorhandenen Felder eintragen: keine Datenbankänderung.
2. **Gewählt:** auch Gewichte, Anhängelast, Dachlast, Tank, Motor und Verbrauch anzeigen. Das Fahrzeug speichert das gewählte Modell; die Angaben selbst liegen als Katalog im Code, damit eine Korrektur alle Fahrzeuge erreicht und sie offline verfügbar sind.

## Festlegungen

- Liste: „Eigenes Fahrzeug“ und „Land Rover Defender 110 D300 (L663)“.
- Auswahl trägt Höhe 1,97 m, Breite 2,11 m (mit Spiegeln) und Länge 5,02 m (mit Reserverad) ein; die Felder bleiben änderbar.
- Seite `/fahrzeug`, erreichbar aus den Einstellungen; kein neuer Menüpunkt.
- Luftdruck: drei getrennt beschriftete Herkünfte. Eigene Werte vom Aufkleber in der Fahrertür (speicherbar, maßgeblich), Werte aus Drittquellen für die Straße (als nicht vom Hersteller bestätigt markiert), allgemeine Richtwerte fürs Gelände.

## Nicht-Ziele

Weitere Modelle, eigene Kataloge durch Benutzer, Änderung der Routenberechnung.
