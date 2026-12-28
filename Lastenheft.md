# Personal Travel Dashboard
## Technisches Lastenheft – Version 1.0

**Projektziel:** Entwicklung einer privaten, webbasierten und offlinefähigen Multi-User-Reiseplattform mit KI-gestützter Reiseplanung.

**Primäre Plattform:** Responsive Web-App / Progressive Web App (PWA)

**Zielgeräte:** Desktop, iPhone, iPad

**Hosting:** Vercel + Supabase

**Karten:** MapLibre GL JS + regionale PMTiles-Pakete

**KI:** Anthropic Claude API

---

# 1. Produktvision

Die Anwendung dient der Planung, Organisation, Durchführung und Dokumentation individueller Reisen.

Sie muss unabhängig von einer konkreten Reise, einem Land oder einer Reiseart funktionieren.

Die Plattform kombiniert:

- Interaktive Reiseplanung
- Geografische Darstellung
- Verwaltung von Reisezielen und POIs
- Tages- und Routenplanung
- Camping- und Unterkunftsverwaltung
- Outdoor-Aktivitäten
- KI-gestützte Recherche
- KI-gestützte Routenoptimierung
- Gemeinsame Reiseplanung
- Offline-Nutzung
- Reisejournal und Kostenverwaltung

Die erste Reise ist ein vierwöchiger Roadtrip durch Norwegen und Schweden.

Die Datenstruktur und Softwarearchitektur dürfen jedoch keine Norwegen- oder Skandinavien-spezifischen Abhängigkeiten enthalten.

# 2. Benutzer und Berechtigungen

Die Anwendung unterstützt mehrere Benutzer und gemeinsame Reisen.

## 2.1 Benutzerrollen

**Owner**
- Erstellt und verwaltet eine Reise.
- Lädt weitere Benutzer ein.
- Vergibt Rollen.
- Kann alle Reisedaten verwalten.
- Kann die Reise löschen.

**Editor**
- Kann Reiseziele hinzufügen und bearbeiten.
- Kann Tagesetappen ändern.
- Kann Aktivitäten und Unterkünfte verwalten.
- Kann gemeinsame Notizen und Ausgaben bearbeiten.

**Viewer**
- Kann Reiseinformationen ansehen.
- Kann Karten und Tagesplanung verwenden.
- Kann keine gemeinsamen Reisedaten verändern.

**Personal User Data**
- Persönliche Notizen.
- Private Favoriten.
- Persönliche Bewertungen.
- Private Journal-Einträge.

Persönliche Daten dürfen nicht automatisch für andere Reiseteilnehmer sichtbar sein.

## 2.2 Einladungssystem

- Einladung per E-Mail.
- Einladung über einen zeitlich begrenzten Link.
- Einladungen können widerrufen werden.
- Berechtigungen können nachträglich geändert werden.
- Zugriff auf Reisen ausschließlich nach erfolgreicher Authentifizierung.

# 3. Hauptmodule

## 3.1 Dashboard

Zentrale Startseite mit:

- Aktiven Reisen.
- Kommenden Reisen.
- Letzten Änderungen.
- Reiseübersicht.
- Anzahl der gespeicherten POIs.
- Anzahl der geplanten Aktivitäten.
- Buchungsstatus.
- Budgetübersicht.
- Offline-Downloadstatus.

## 3.2 Reiseverwaltung

Jede Reise besitzt:

- Name
- Beschreibung
- Start- und Enddatum
- Teilnehmer
- Länder
- Regionen
- Reiseart
- Titelbild
- Geplante Route
- Budget
- Status

Eine Reise kann als Vorlage für eine neue Reise dupliziert werden.

## 3.3 Interaktive Karte

Die Karte ist eine zentrale Funktion der Anwendung.

Technologie:
- MapLibre GL JS
- OpenStreetMap-basierte Geodaten
- PMTiles für Offline-Karten
- PostGIS für räumliche Abfragen

Kartenfunktionen:

- Zoomen und Verschieben.
- Marker für Reiseziele.
- Marker für Campingplätze.
- Marker für Unterkünfte.
- Marker für Aktivitäten.
- Marker für Wanderungen.
- Marker für Aussichtspunkte.
- Darstellung geplanter Routen.
- Darstellung tatsächlicher Routen.
- Ein- und Ausblenden von Layern.
- Filter nach Kategorien.
- Anzeige von POI-Details.
- Anzeige von GPS-Koordinaten.
- Aktuelle Position nach Benutzerfreigabe.
- Navigation zum gewählten Ziel über externe Navigationsanwendungen.

Die Karte muss auf Mobilgeräten vollständig bedienbar sein.

## 3.4 POI-Verwaltung

Jeder Point of Interest erhält:

- Eindeutige ID.
- Name.
- Beschreibung.
- Kategorie.
- GPS-Koordinaten.
- Adresse.
- Land.
- Region.
- Bilder.
- Website.
- Telefonnummer.
- Preisangaben, sofern relevant.
- Öffnungszeiten, sofern relevant.
- Saisonale Einschränkungen.
- Quelle.
- Prüfdatum.
- Vertrauenswürdigkeitsstatus.
- Persönliche Bewertung.

Status:
- Ungeprüft
- Recherchiert
- Verifiziert
- Vorgemerkt
- Geplant
- Besucht
- Nicht mehr relevant

POIs müssen unabhängig von einer bestimmten Reise gespeichert und mehreren Reisen zugeordnet werden können.

## 3.5 Tagesplanung

Jeder Reisetag enthält:

- Datum.
- Tagesüberschrift.
- Startpunkt.
- Zielpunkt.
- Geplante Route.
- Fahrstrecke.
- Geschätzte Fahrzeit.
- Zwischenstopps.
- Aktivitäten.
- Übernachtung.
- Notizen.
- Alternativen.

Funktionen:

- Tage hinzufügen und verschieben.
- Reiseziele per Drag & Drop verschieben.
- Zwischenstopps hinzufügen.
- Etappen aufteilen.
- Etappen zusammenführen.
- Alternativrouten speichern.
- Geplante und tatsächliche Etappen vergleichen.

## 3.6 Camping und Unterkünfte

Kategorien:

- Campingplatz
- Wohnmobilstellplatz
- Naturcamping
- Hütte
- Hotel
- Ferienwohnung
- Freistehplatz

Informationen:

- Preis.
- Ausstattung.
- Strom.
- Wasser.
- Sanitäranlagen.
- Entsorgung.
- WLAN.
- Zufahrt.
- Fahrzeugbeschränkungen.
- Reservierung.
- Verfügbarkeit.
- Saison.
- Quellen.

Rechtliche Informationen zum Freistehen müssen landesspezifisch recherchiert und mit offiziellen Quellen dokumentiert werden.

## 3.7 Aktivitäten

Kategorien:

- Wandern
- Bergsteigen
- Kajak
- Canyoning
- Reiten
- Whale Watching
- Radfahren
- Angeln
- Sightseeing
- Naturbeobachtung

Wanderungen benötigen zusätzlich:

- Distanz.
- Höhenmeter.
- Dauer.
- Schwierigkeitsgrad.
- Höhenprofil.
- Startpunkt.
- Zielpunkt.
- GPX-Datei, sofern verfügbar.
- Saisonale Einschränkungen.
- Sicherheitsinformationen.

## 3.8 Budget

Kostenkategorien:

- Kraftstoff.
- Fähren.
- Maut.
- Camping.
- Unterkünfte.
- Verpflegung.
- Aktivitäten.
- Sonstiges.

Darstellung:

- Geplantes Budget.
- Tatsächliche Kosten.
- Kosten je Kategorie.
- Kosten je Reisetag.
- Kosten je Teilnehmer.
- Gemeinsame und persönliche Ausgaben.

Unterstützung mehrerer Währungen.

## 3.9 Reisejournal

- Textnotizen.
- Fotos.
- Datum und Standort.
- Verknüpfung mit POIs.
- Verknüpfung mit Reisetagen.
- Private oder gemeinsame Einträge.

Fotos müssen auch offline vorgemerkt und später hochgeladen werden können.

---

# 4. KI-Reiseassistent

Anthropic Claude API wird serverseitig integriert.

## 4.1 Recherche

Claude kann:

- Reiseziele recherchieren.
- Sehenswürdigkeiten identifizieren.
- Campingplätze finden.
- Aktivitäten vorschlagen.
- Saisonale Besonderheiten prüfen.
- Informationen vergleichen.
- Quellen dokumentieren.

Jedes Rechercheergebnis muss strukturierte Daten liefern.

Mindestfelder:

- Name
- Kategorie
- Beschreibung
- Koordinaten, falls verifiziert
- Quellen-URL
- Abrufdatum
- Prüfstatus
- Vertrauenswürdigkeit

Unbekannte Informationen müssen als unbekannt gekennzeichnet werden.

## 4.2 Reiseplanung

Claude kann:

- Tagesetappen optimieren.
- Fahrtstrecken vergleichen.
- Alternative Routen vorschlagen.
- Reiseziele geografisch gruppieren.
- Aktivitäten entlang einer Route finden.
- Übernachtungsalternativen suchen.
- Zeitliche Konflikte erkennen.

## 4.3 Interaktion mit der Datenbank

Claude erhält ausschließlich definierte Backend-Tools.

Beispiele:

- search_places
- get_trip
- get_trip_itinerary
- create_place_draft
- update_trip_day
- add_route_stop
- search_nearby_places
- save_research_result
- compare_routes
- get_weather_forecast

Schreibende Aktionen müssen vor ihrer Ausführung bestätigt werden.

Löschungen und Buchungen erfordern immer eine explizite Benutzerbestätigung.

## 4.4 KI-Betrieb

Die Anwendung muss auch ohne Claude funktionieren.

Offline:
- Lokale Suche.
- Lokale Filter.
- Zugriff auf gespeicherte Informationen.
- Bearbeitung eigener Daten.
- Synchronisation bei Wiederverbindung.

Online:
- KI-Recherche.
- Routenoptimierung.
- Live-Wetter.
- Neue Empfehlungen.

---

# 5. Offline-Architektur

## 5.1 Anwendung

Service Worker speichert:
- App-Shell.
- JavaScript.
- CSS.
- Icons.
- notwendige statische Ressourcen.

## 5.2 Daten

IndexedDB mit Dexie.js.

Offline verfügbar:
- Reisen.
- Reisetage.
- POIs.
- Routen.
- Aktivitäten.
- Unterkünfte.
- Buchungsinformationen.
- Notizen.
- Budget.
- ausgewählte Bilder.

## 5.3 Synchronisation

Jeder lokale Datensatz erhält:

- ID.
- updated_at.
- version.
- sync_status.
- deleted_at, sofern gelöscht.

Änderungen werden lokal vorgemerkt.

Nach Wiederherstellung der Verbindung:
1. Verbindung prüfen.
2. Ausstehende Änderungen übertragen.
3. Serveränderungen abrufen.
4. Konflikte erkennen.
5. Konfliktlösung durchführen.
6. Synchronisationsstatus aktualisieren.

Keine stillschweigende Überschreibung konkurrierender Änderungen.

## 5.4 Offline-Karten

MapLibre GL JS und PMTiles.

Benutzer können regionale Kartenpakete auswählen.

Ein Kartenpaket beinhaltet:

- Vektorkartendaten.
- Kartenstil.
- Schriftarten.
- Sprites.
- notwendige Metadaten.
- Versionsnummer.
- Prüfsumme.
- geografische Abdeckung.

Kartendaten müssen tatsächlich lokal gespeichert werden.

Ein eigener lokaler PMTiles-Reader muss den Zugriff auf die gespeicherten Archive ermöglichen.

Die Offline-Darstellung muss unabhängig vom Internetzugang funktionieren.

Kartendaten dürfen ausschließlich aus Quellen bezogen werden, deren Nutzungsbedingungen die Speicherung und Offline-Nutzung erlauben.

## 5.5 Offline-Management

- Region auswählen.
- Speicherbedarf anzeigen.
- Download starten.
- Downloadfortschritt anzeigen.
- Paket prüfen.
- Paket löschen.
- Paket aktualisieren.
- Offline-Funktion testen.

Speicherbedarf und Browserlimits müssen berücksichtigt werden.

---

# 6. Datenbankarchitektur

PostgreSQL mit PostGIS.

Mindestens folgende Tabellen:

- profiles
- trips
- trip_members
- trip_invitations
- regions
- trip_days
- places
- place_categories
- trip_places
- routes
- route_stops
- activities
- accommodations
- bookings
- sources
- expenses
- journal_entries
- offline_packages
- sync_operations
- ai_research_jobs

Alle Tabellen erhalten UUID-basierte Primärschlüssel.

Geografische Positionen werden als PostGIS-Geometrien mit eindeutig definiertem Koordinatenreferenzsystem gespeichert.

Beziehungen zwischen Reisen und POIs müssen n:m-fähig sein.

Alle gemeinsamen Daten müssen über Reisezugehörigkeit und Benutzerberechtigungen geschützt werden.

---

# 7. Sicherheit und Datenschutz

- Supabase Auth.
- Row Level Security für sämtliche nutzerbezogenen Tabellen.
- Rollenbasierte Berechtigungen.
- Serverseitige API-Schlüssel.
- Keine Secrets im Frontend.
- Validierung sämtlicher API-Eingaben.
- Rate Limiting für KI-Anfragen.
- Schutz vor unberechtigten Datenbankänderungen.
- Private Storage-Buckets.
- Zeitlich begrenzte Download-URLs.
- Protokollierung wichtiger Änderungen.
- Keine Weitergabe privater Reisedaten an externe KI-Dienste ohne entsprechende Funktion und Transparenz.

Claude darf nur die für die jeweilige Anfrage benötigten Reisedaten erhalten.

---

# 8. Qualitätssicherung

Automatisierte Tests:

- Unit Tests.
- Integration Tests.
- End-to-End Tests.
- Berechtigungstests.
- Offline-Tests.
- Synchronisationstests.
- Kartenfunktionstests.
- Mobile-Tests.

Besonders wichtige Tests:

1. Benutzer A darf keine privaten Reisen von Benutzer B öffnen.
2. Viewer dürfen keine gemeinsamen Daten verändern.
3. Editor darf keine Owner-Berechtigungen vergeben.
4. Offline erstellte Notizen bleiben nach App-Neustart erhalten.
5. Offline geänderte Reisedaten werden später synchronisiert.
6. Konflikte werden erkannt.
7. Offline-Karten funktionieren nach Download ohne Internet.
8. Kartenstile, Schriftarten und Symbole werden offline geladen.
9. Die Anwendung funktioniert auf iOS Safari und Desktop-Browsern.
10. Claude kann keine unbestätigten schreibenden Aktionen ausführen.

---

# 9. Nicht-funktionale Anforderungen

- Responsive Design.
- Mobile-first Bedienung.
- Intuitive Navigation.
- Modularer Code.
- TypeScript.
- Dokumentierte API-Schnittstellen.
- Versionskontrolle mit Git.
- Automatisierte Tests.
- Fehlerprotokollierung.
- Datenbankmigrationen.
- Backup- und Wiederherstellungskonzept.
- Gute Performance auch bei mehreren tausend POIs.
- Keine Abhängigkeit von einer einzelnen Reise oder einem einzelnen Land.

---

# 10. Abnahmekriterien für Version 1

Die erste vollständige Version gilt als erfolgreich, wenn:

1. Benutzerkonten angelegt werden können.
2. Reisen erstellt und geteilt werden können.
3. Rollen korrekt funktionieren.
4. Reiseziele gespeichert und bearbeitet werden können.
5. Eine interaktive Karte vorhanden ist.
6. POIs kategorisiert und gefiltert werden können.
7. Tagesetappen geplant werden können.
8. Campingplätze und Aktivitäten verwaltet werden können.
9. Die wichtigsten Daten offline verfügbar sind.
10. Regionale Karten heruntergeladen und offline angezeigt werden können.
11. Änderungen offline möglich sind.
12. Änderungen später synchronisiert werden.
13. Claude auf Reisedaten zugreifen kann.
14. Claude Rechercheergebnisse mit Quellen speichern kann.
15. Schreibende KI-Aktionen eine Freigabe erfordern.
16. Die Anwendung auf iPhone und Desktop funktioniert.

---

# 11. Technische Prioritäten

**Priorität P0 – Grundfunktion**
- Authentifizierung.
- Reisen.
- Benutzerrollen.
- Datenbank.
- Karte.
- POIs.
- Tagesplanung.

**Priorität P1 – Offline**
- PWA.
- IndexedDB.
- Synchronisation.
- Offline-Karten.

**Priorität P2 – KI**
- Claude API.
- Recherche.
- Datenbankzugriff.
- Routenoptimierung.

**Priorität P3 – Erweiterungen**
- Budget.
- Buchungen.
- Journal.
- Fotos.
- GPX.
- Wetter.
- Erweiterte Auswertungen.

---

# 12. Entwicklungsgrundsatz

Die Anwendung wird in funktionierenden, getesteten Modulen entwickelt.

Keine Implementierung umfangreicher Funktionen ohne vorherige Prüfung der Architektur.

Jede Phase muss:
- dokumentiert,
- getestet,
- nachvollziehbar,
- versioniert
- und eigenständig lauffähig sein.

Claude Code muss bei technischen Entscheidungen auf dieses Lastenheft zurückgreifen.

Abweichungen sind zu dokumentieren und zu begründen.
