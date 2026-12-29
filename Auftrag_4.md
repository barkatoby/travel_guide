Implementiere die vollständige Offline-Architektur.

TECHNOLOGIE:

- PWA
- Service Worker
- Workbox
- IndexedDB
- Dexie.js
- MapLibre
- PMTiles

AUFGABEN:

1. Implementiere die installierbare PWA.
2. Implementiere Caching der Anwendung.
3. Erstelle eine lokale Datenbank mit Dexie.js.
4. Speichere Reisen und POIs lokal.
5. Speichere Tagesplanung lokal.
6. Speichere Notizen und Ausgaben lokal.
7. Implementiere eine Synchronisationsqueue.
8. Implementiere Konflikterkennung.
9. Implementiere Wiederherstellung der Verbindung.
10. Implementiere Statusanzeigen für die Synchronisation.

OFFLINE-KARTEN:

1. Erstelle ein regionales Kartenpaket-System.
2. Unterstütze PMTiles-Archive.
3. Implementiere den Download regionaler Pakete.
4. Speichere Pakete lokal.
5. Implementiere einen lokalen PMTiles-Reader.
6. Stelle sicher, dass Kartenstil, Schriftarten und Sprites offline verfügbar sind.
7. Implementiere Paketversionierung.
8. Implementiere Integritätsprüfungen.
9. Implementiere Speicherverwaltung.
10. Implementiere das Löschen und Aktualisieren von Paketen.

WICHTIG:

Offline-Karten müssen auch nach einem vollständigen Neustart der Anwendung funktionieren.

Verlasse dich nicht ausschließlich auf Browser-Caches.

Berücksichtige iOS-Speicherlimits und mögliche Browser-Eviction.

Implementiere eine Offline-Diagnose, die anzeigt:

- Welche Reisen offline verfügbar sind.
- Welche Daten fehlen.
- Welche Kartenpakete installiert sind.
- Wie viel Speicher belegt ist.
- Wann die letzte Synchronisation stattfand.

TESTS:

- Flugmodus aktivieren.
- Anwendung neu starten.
- Karte öffnen.
- POIs öffnen.
- Notizen bearbeiten.
- Änderungen speichern.
- Internet wieder aktivieren.
- Synchronisation überprüfen.

Dokumentiere bekannte Einschränkungen der Browserplattform.
