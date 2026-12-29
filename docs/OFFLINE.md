# Offline-Betrieb

## Was ohne Verbindung geht

- Die App starten, auch nach einem Neustart, wenn man vorher einmal online angemeldet war.
- Reisen, Orte, Tagesplanung und Karte ansehen.
- Reisedaten, Orte, Tagesplanung, persönliche Angaben, Quellen und Profil ändern. Die Änderungen warten auf dem Gerät und werden später übertragen.

## Was nur online geht

- Anmelden, Passwort ändern.
- Eine Reise anlegen, duplizieren oder endgültig löschen, Einladungen, Mitgliederrollen.
- Das Kartenbild. Ohne Verbindung erscheinen Orte und Linien auf leerem Grund.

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

Beim Abmelden werden die lokalen Daten gelöscht. Stehen noch Änderungen an, fragt die App vorher.

## Grenzen des Browsers

- Safari kann Website-Daten nach längerer Nichtnutzung oder bei Platzmangel löschen. Als App auf dem Home-Bildschirm ist das Risiko kleiner; die App kann dauerhaftes Speichern nur anfragen.
- Ohne Hintergrund-Synchronisation: Abgeglichen wird, wenn die App offen ist (beim Start, beim Zurückkehren, bei neuer Verbindung, jede Minute und auf Knopfdruck).
- Ohne HTTPS (außer `localhost`) gibt es keinen Service Worker.

## Noch nicht umgesetzt

- Kartenpakete (PMTiles, [ADR 0005](adr/0005-offline-karten.md)): Download, Prüfung, Verwaltung. Dafür fehlen ein Speicherort und die Wahl der Datenquelle.
- Test auf einem echten iPhone.

## Prüfen

`npm run test:e2e` enthält einen Durchlauf mit Flugmodus, Neustart, Änderungen und Konflikt (`tests/e2e/offline.spec.ts`), in Chromium.
