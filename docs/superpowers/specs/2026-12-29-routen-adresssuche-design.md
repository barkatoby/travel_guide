# Entwurf: Straßenrouten und Adresssuche

Stand: 29.12.2026, noch nicht freigegeben.

## Absicht

Für jeden Reisetag echte Straßenkilometer und Fahrzeiten statt Luftlinie, und Orte per Name oder Adresse anlegen statt Koordinaten einzutippen.

## Ziele

- Je Reisetag entsteht automatisch eine Straßenroute aus Start, Zwischenstopps, Ziel und Übernachtung, mit Kilometern und Fahrzeit.
- Tage mit Fähre sind gekennzeichnet. Je Tag lässt sich „Fähre vermeiden“ wählen.
- Beim Anlegen und Bearbeiten eines Ortes liefert eine Suche Name, Adresse, Koordinaten und Land.
- Berechnete Routen sind ohne Netz sichtbar, und die Offline-Karten folgen ihnen.

## Nicht Teil

- Alternativrouten, Variantenvergleich, Umformen der Strecke von Hand.
- Fahrzeugprofile für Wohnmobil oder Anhänger. Gerechnet wird mit dem Pkw.
- Fahrpläne, Wartezeiten, Preise und Buchung von Fähren; Verkehrslage; Maut.
- Abbiegehinweise. Zum Navigieren bleiben die Links in externe Karten-Apps.

## Vermeiden

- Eine veraltete Route darf nie so aussehen, als gehöre sie zum geänderten Tag.
- Luftlinie und Fahrstrecke dürfen nicht unmarkiert gemischt werden.
- Der Schlüssel darf nicht in den Browser, ins Repository oder in Protokolle gelangen.
- Importierte GPX-Strecken werden nie überschrieben.

## Randbedingungen

- Keine Kosten: Geoapify, kostenloser Tarif ohne Kreditkarte (3000 Credits am Tag). Eine Route kostet je Wegpunktpaar 1 Credit und zusätzlich 1 je volle 500 km; eine Suchanfrage 1 Credit.
- Offline-first (ADR 0004): Die Oberfläche liest nur aus der lokalen Datenbank.
- Rechte setzt RLS durch (ADR 0003). Betrachter berechnen nicht und schreiben nicht.
- Namensnennung: „Powered by Geoapify“ mit Link sowie OpenStreetMap, an Karte und Suche.
- Speichern: Geoapify erlaubt laut Produktseiten das Speichern der Ergebnisse; die Nutzungsbedingungen (geprüft 29.12.2026) verbieten es nicht und verlangen die Namensnennung.

## Ansätze

| Ansatz                  | Dafür                                                                                | Dagegen                                                         |
| ----------------------- | ------------------------------------------------------------------------------------ | --------------------------------------------------------------- |
| **Geoapify** (gewählt)  | ein Konto für Suche und Route, keine Kreditkarte, Fähren markiert, Suche beim Tippen | kommerzieller Anbieter                                          |
| openrouteservice        | gemeinnützig                                                                         | Schnittstelle 2026 umgezogen, Grenzen schlechter dokumentiert   |
| Freie Server ohne Konto | keine Anmeldung                                                                      | nur gelegentliche Nutzung, keine Zusage, Fähren nicht steuerbar |

toby hat „automatisch“ (statt Variantenvergleich) und Geoapify gewählt.

## Aufbau

### Server

Zwei Route Handler; nur sie kennen den Schlüssel (`GEOAPIFY_API_KEY`, ohne `NEXT_PUBLIC_`). Antworten im Format aus `docs/API_DESIGN.md`.

- `POST /api/routes/calculate`: Wegpunkte (2 bis 25) und `avoidFerries`; liefert Verlauf, Meter, Sekunden, `hasFerry`. `mode=drive`.
- `GET /api/geocode?text=…`: bis zu 5 Treffer in Deutsch, mit Name, Adresse, Koordinaten, Ländercode.

Beide verlangen eine gültige Supabase-Sitzung, prüfen die Eingaben und reichen 429 und Ausfälle als solche weiter. Der Browser spricht nur mit der eigenen App, die Content-Security-Policy bleibt unverändert. Der Anbieter steht an einer Stelle (`src/services/routing/`), damit er austauschbar bleibt.

Bekannte Grenze: Die Registrierung ist offen. Ein fremdes Konto könnte das Tageskontingent aufbrauchen; Kosten entstehen nicht.

### Daten

Neue Migration:

- `trip_days.avoid_ferries boolean not null default false`
- `routes.has_ferry boolean not null default false`
- `routes.input_key text`: Wegpunkte in Reihenfolge (5 Nachkommastellen) und Fährenwahl, aus denen die Route berechnet wurde.

Eine berechnete Route hat `kind = 'planned'`, `calculation_source = 'geoapify'` und als ID die ID ihres Reisetags, damit zwei Geräte keine doppelten Routen erzeugen. Der Verlauf wird vor dem Speichern auf rund 20 m vereinfacht. Lokale Datenbank, Typen und Abgleich werden um die Spalten ergänzt.

### Wann berechnet wird

Eine Funktion bestimmt die Wegpunkte eines Tages für Übersicht, Karte und Offline-Karten: die Regel von `dayLegs` (ohne eigenen Start beginnt der Tag, wo der vorige endete), ohne verworfene Orte. Heute rechnen diese drei Stellen unterschiedlich. Öffnet jemand mit Schreibrecht online Übersicht, Tagesplan oder Karte einer Reise, oder ändert dort Stationen, berechnet die App nacheinander alle Tage, deren `input_key` nicht mehr passt. Hat ein Tag keine zwei Stationen mit Koordinaten mehr, wird seine Route gelöscht. Schlägt eine Berechnung fehl, bleibt der Tag bei der Luftlinie; neuer Versuch beim nächsten Öffnen, nicht in einer Schleife.

### Anzeige

- Übersicht und Tagesplan je Tag: „312 km · 4 Std. 40 Min. · mit Fähre“. Ohne passende Route: Kilometer mit dem Zusatz „Luftlinie“. Summen nennen, wenn ein Teil Luftlinie ist.
- Tagesplan je Tag: Schalter „Fähre vermeiden“. Gibt es keinen Landweg, steht dort „Fähre nötig“.
- Stationen ohne Position werden beim Tag genannt.
- Karte (auch in der Übersicht): Ein Tag mit passender Route zeigt die Straße, sonst die gerade Linie, nie beides. Veraltete berechnete Routen werden nirgends gezeichnet.
- Importierte GPX-Strecken bleiben eine zusätzliche Linie. Sie zählen nie für Tageskilometer oder Fahrzeit.
- Fahrzeiten sind als Schätzung ohne Pausen und Fährenwartezeit beschriftet.

### Adresssuche

Im Ortsformular steht oben „Suchen“: ab 3 Zeichen, nach kurzer Tipppause. Ein Treffer füllt Koordinaten, Adresse, Land und, falls leer, den Namen. Alles bleibt von Hand änderbar. Ohne Netz ist das Feld deaktiviert und sagt warum.

### Offline-Karten

`tripLegs` nimmt gespeicherte Routen schon auf, lädt aber zusätzlich immer die geraden Verbindungen. Verbindungen, die eine passende berechnete Route abdeckt, entfallen künftig; GPX-Strecken werden wie bisher zusätzlich geladen. Schon gespeicherte Karten melden sich über den bestehenden Aktualisieren-Weg.

## Prüfen

- Einheitentests: Wegpunkte, `input_key`, Vereinfachung, Summen mit gemischten Quellen, `tripLegs`.
- Route Handler mit nachgestellter Antwort des Anbieters: ohne Sitzung 401, falsche Eingabe 400, Limit 429, Ausfall 503.
- Datenbanktests für die neuen Spalten und die Rechte; Browsertest mit abgefangenen Anfragen.
- Einmal echt gegen Geoapify, mit einer öffentlichen Beispielstrecke mit Fähre.

## Was dafür nötig ist

- Ein kostenloses Geoapify-Konto und ein Schlüssel, den toby selbst einträgt: in der Cloud-Umgebung zum Testen, später bei Netlify. Er gehört nicht in den Chat.
- Freigabe von `api.geoapify.com` in der Cloud-Umgebung.

## Dem Bau überlassen

Genaue Gestaltung der Zeilen und des Suchfelds, Aufteilung der Module, Verhalten bei gleichzeitigem Einfügen derselben Route.
