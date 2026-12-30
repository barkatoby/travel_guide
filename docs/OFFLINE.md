# Offline-Betrieb

## Was ohne Verbindung geht

- Die App starten, auch nach einem Neustart, wenn man vorher einmal online angemeldet war.
- Reisen, Orte, Tagesplanung und Karte ansehen.
- Reisedaten, Orte, Tagesplanung, persönliche Angaben, Quellen und Profil ändern. Die Änderungen warten auf dem Gerät und werden später übertragen.

## Was nur online geht

- Anmelden, Passwort ändern.
- Eine Reise anlegen, duplizieren oder endgültig löschen, Einladungen, Mitgliederrollen.
- Die Online-Karte. Ohne Verbindung zeigt die Karte die gespeicherten [Offline-Karten](KARTEN.md#offline-karten), außerhalb davon leeren Grund.
- Offline-Karten laden.

Ausgaben und Journaleinträge lassen sich ebenfalls offline erfassen. Fotos werden auf dem Gerät vorgemerkt und beim nächsten Abgleich hochgeladen.

Fotos anderer sind offline nur sichtbar, wenn sie vorher einmal angezeigt wurden.

## Aufbau

| Teil             | Ort                                 |
| ---------------- | ----------------------------------- |
| Lokale Datenbank | `src/services/local-db` (Dexie)     |
| Warteschlange    | `src/services/sync/engine.ts`       |
| Service Worker   | `src/app/sw.ts` (Serwist)           |
| Offline-Seite    | `src/app/(app)/offline`             |
| Statusanzeige    | `src/features/offline`, `/abgleich` |

Der Service Worker speichert nur Programmdateien. Schlägt der Aufruf einer Seite fehl, liefert er `/offline`; diese zeigt anhand der Adresse die passende Ansicht aus den lokalen Daten. Eine neue Route muss deshalb auch in `offline-router.tsx` stehen.

Beim Abmelden werden die lokalen Daten gelöscht. Offline-Karten bleiben, ihre Namen werden entfernt. Stehen noch Änderungen an, fragt die App vorher. Beendet der Server die Sitzung, löscht das Gerät die Daten ohne Rückfrage (ADR 0019).

## Grenzen des Browsers

- Safari kann Website-Daten nach längerer Nichtnutzung oder bei Platzmangel löschen. Als App auf dem Home-Bildschirm ist das Risiko kleiner; die App kann dauerhaftes Speichern nur anfragen.
- Ohne Hintergrund-Synchronisation: Abgeglichen wird, wenn die App offen ist (beim Start, beim Zurückkehren, bei neuer Verbindung, jede Minute und auf Knopfdruck).
- Ohne HTTPS (außer `localhost`) gibt es keinen Service Worker.

## Noch nicht umgesetzt

- Laden im Hintergrund: Eine Offline-Karte lädt nur, solange die App offen ist.
- Test auf einem echten iPhone.

## Prüfen

`npm run test:e2e` enthält einen Durchlauf mit Flugmodus, Neustart, Änderungen und Konflikt (`tests/e2e/offline.spec.ts`), in Chromium.
