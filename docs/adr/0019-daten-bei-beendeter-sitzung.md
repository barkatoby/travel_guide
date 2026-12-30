# 0019: Daten löschen, wenn der Server die Sitzung beendet

Stand: angenommen (30.12.2026)

## Entscheidung

- Beendet der Server eine Sitzung, löscht das betroffene Gerät Reisedaten, Fehlerprotokoll und die Namen der Offline-Karten. Das passiert nach „Auf allen Geräten abmelden“, nach einer Passwortänderung und wenn das Konto gesperrt oder gelöscht wird.
- Gelöscht wird nur, wenn der Anmeldedienst das ausdrücklich sagt (`refresh_token_not_found`, `session_not_found`, `user_not_found`, `user_banned`). Netzfehler, ein pausiertes Projekt oder eine Drosselung zeigen nur die Anmeldung, die Daten bleiben.

## Grund

Wunsch des Auftraggebers: Auf einem verlorenen Gerät sollen keine Reisedaten liegen bleiben.

## Folgen

- Noch nicht übertragene Änderungen auf diesem Gerät gehen dabei verloren.
- Ein Gerät ohne Verbindung behält seine Daten, bis es wieder online ist. Die laufende Sitzung gilt dort noch bis zu einer Stunde.
