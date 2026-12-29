# Entwurf: Straßenrouten, Fahrzeugprofil und Adresssuche

Stand: 29.12.2026, zweite Fassung (Fahrzeug und Schotterwege ergänzt), noch nicht freigegeben.

## Absicht

Für jeden Reisetag echte Straßenkilometer und Fahrzeiten statt Luftlinie, und Orte per Name oder Adresse anlegen statt Koordinaten einzutippen. Die Route soll zum eigenen Fahrzeug passen, vor allem zur Durchfahrtshöhe.

## Ziele

- Je Reisetag entsteht automatisch eine Straßenroute aus Start, Zwischenstopps, Ziel und Übernachtung, mit Kilometern und Fahrzeit.
- Tage mit Fähre sind gekennzeichnet. Je Tag lässt sich „Fähre vermeiden“ wählen.
- Beim Anlegen und Bearbeiten eines Ortes liefert eine Suche Name, Adresse, Koordinaten und Land.
- Fahrzeuge werden in den Einstellungen hinterlegt (Abmessungen, Dachaufbau, Anhänger) und je Reise gewählt.
- Zu einem Tag kann die App eine Alternative über legal befahrbare Schotter- und Waldwege vorschlagen.
- Berechnete Routen sind ohne Netz sichtbar, und die Offline-Karten folgen ihnen.

## Nicht Teil

- Frei speicherbare Routenvarianten, Umformen der Strecke von Hand.
- Fahren im Gelände abseits von Wegen. Das ist in Norwegen und Schweden grundsätzlich verboten und wird nirgends vorgeschlagen.
- Automatisches Nachschlagen der Maße zu einem Fahrzeugmodell; die Maße trägt man ein (Fahrzeugschein, nachmessen).
- Gewichts- und Längenbeschränkungen: Das Pkw-Profil des Dienstes prüft nur Höhe und Breite.
- Fahrpläne, Wartezeiten, Preise und Buchung von Fähren; Verkehrslage; Maut.
- Abbiegehinweise. Zum Navigieren bleiben die Links in externe Karten-Apps. Diese kennen die Fahrzeugmaße nicht.

## Vermeiden

- Eine veraltete Route darf nie so aussehen, als gehöre sie zum geänderten Tag.
- Luftlinie und Fahrstrecke dürfen nicht unmarkiert gemischt werden.
- Der Schlüssel darf nicht in den Browser, ins Repository oder in Protokolle gelangen.
- Importierte GPX-Strecken werden nie überschrieben.
- Die App darf nicht den Eindruck erwecken, Durchfahrtshöhe oder Befahrbarkeit seien garantiert.

## Randbedingungen

- Keine Kosten. Suche: Geoapify, kostenloser Tarif ohne Kreditkarte (3000 Anfragen am Tag). Routen: öffentlicher Valhalla-Server des FOSSGIS e.V. (`valhalla1.openstreetmap.de`), ohne Konto und Schlüssel, höchstens 1 Anfrage je Sekunde, von Freiwilligen betrieben, ohne Verfügbarkeitszusage. Die App meldet sich mit `User-Agent` und `X-Client-Id` (nur App-Name) und wartet bei Ablehnung.
- Offline-first (ADR 0004): Die Oberfläche liest nur aus der lokalen Datenbank.
- Rechte setzt RLS durch (ADR 0003). Betrachter berechnen nicht und schreiben nicht.
- Namensnennung: an der Suche „Powered by Geoapify“, an der Karte Valhalla, FOSSGIS und OpenStreetMap.
- Speichern: Geoapify erlaubt laut Produktseiten das Speichern der Ergebnisse; die Nutzungsbedingungen (geprüft 29.12.2026) verbieten es nicht und verlangen die Namensnennung.

## Ansätze

| Ansatz für Routen                   | Dafür                                                                       | Dagegen                                                                           |
| ----------------------------------- | --------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| **Valhalla beim FOSSGIS** (gewählt) | Höhe und Breite auch für Pkw, Schotterwege und Fähren steuerbar, ohne Konto | Freiwilligen-Server ohne Zusage, keine Anhängerlogik                              |
| HERE                                | kennt Höhe und Anhänger                                                     | Firmenkonto, Bedingungen zu Kosten und Speichern offen, kaum Schotter-Vorschläge  |
| nur Geoapify                        | ein Anbieter für alles                                                      | keine eigenen Maße, nur Lkw-Klassen samt Lkw-Verboten, keine Schotter-Alternative |

toby hat „automatisch“ gewählt, für die Suche Geoapify und, nach den neuen Anforderungen, für Routen Valhalla. openrouteservice und Stadia Maps scheiden aus (Höhe nur im Lkw-Profil beziehungsweise kein dauerhaftes Speichern im freien Tarif).

## Aufbau

### Fahrzeug

In den Einstellungen gibt es „Fahrzeuge“: Name, Höhe, Breite, Länge; Dachaufbau als zusätzliche Höhe; optional Anhänger mit Höhe, Breite, Länge und Höchsttempo (Vorgabe 80 km/h). Jedes Fahrzeug gehört dem Benutzer, der es anlegt. Eine Reise hat höchstens ein gewähltes Fahrzeug; wer die Reise bearbeiten darf, wählt eines seiner Fahrzeuge. An der Reise wird eine Kopie der wirksamen Werte gespeichert, damit alle Mitglieder gleich rechnen. Ändert der Besitzer sein Fahrzeug, übernimmt die App die neuen Werte in seine Reisen.

Wirksame Werte: Höhe = größere aus (Fahrzeug + Dachaufbau) und Anhänger, **plus 10 cm Reserve**. Breite = größere aus beiden. Mit Anhänger gilt dessen Höchsttempo. Die Länge wird gespeichert und angezeigt, fließt aber nicht in die Route ein; das steht so am Feld. Ohne Fahrzeug rechnet die App wie für einen gewöhnlichen Pkw und sagt das an der Route.

### Server

Zwei Route Handler; nur sie sprechen mit den Diensten. Antworten im Format aus `docs/API_DESIGN.md`.

- `POST /api/routes/calculate`: Wegpunkte (2 bis 25), `avoidFerries`, `unpaved`, Höhe, Breite, Höchsttempo; liefert Verlauf, Meter, Sekunden, `hasFerry`. Valhalla mit `costing=auto`, `use_ferry` 0 beim Vermeiden, `use_tracks` 1 bei Schotter.
- `GET /api/geocode?text=…`: bis zu 5 Treffer in Deutsch, mit Name, Adresse, Koordinaten, Ländercode. Schlüssel `GEOAPIFY_API_KEY`, ohne `NEXT_PUBLIC_`.

Beide verlangen eine gültige Supabase-Sitzung, prüfen die Eingaben und reichen Limit und Ausfälle als solche weiter. Der Browser spricht nur mit der eigenen App, die Content-Security-Policy bleibt unverändert. Die Anbieter stehen an einer Stelle (`src/services/routing/`), damit sie austauschbar bleiben. Die App ruft die Berechnungen nacheinander mit Abstand auf.

Bekannte Grenze: Die Registrierung ist offen. Ein fremdes Konto könnte die Kontingente belasten; Kosten entstehen nicht.

### Daten

Neue Migration:

- Tabelle `vehicles` (Besitzer, Name, Maße, Dachaufbau, Anhänger), per RLS nur für den Besitzer, im Abgleich wie die übrigen Tabellen.
- `trips.vehicle jsonb`: Kopie der wirksamen Werte samt Fahrzeug-ID.
- `trip_days.avoid_ferries boolean not null default false`
- `trip_days.use_unpaved boolean not null default false`: Die Schotter-Variante ist die Route des Tages.
- `routes.has_ferry boolean not null default false`
- `routes.input_key text`: Wegpunkte in Reihenfolge (5 Nachkommastellen), Fährenwahl, Schotterwahl und wirksame Fahrzeugwerte, aus denen die Route berechnet wurde.

Eine berechnete Route hat `calculation_source = 'valhalla'`. Die Route des Tages hat `kind = 'planned'` und als ID die ID ihres Reisetags, die Alternative `kind = 'alternative'` und eine aus der Tages-ID abgeleitete ID, damit zwei Geräte keine doppelten Routen erzeugen. Der Verlauf wird vor dem Speichern auf rund 20 m vereinfacht. Lokale Datenbank, Typen und Abgleich werden um die Spalten ergänzt.

### Wann berechnet wird

Eine Funktion bestimmt die Wegpunkte eines Tages für Übersicht, Karte und Offline-Karten: die Regel von `dayLegs` (ohne eigenen Start beginnt der Tag, wo der vorige endete), ohne verworfene Orte. Heute rechnen diese drei Stellen unterschiedlich. Öffnet jemand mit Schreibrecht online Übersicht, Tagesplan oder Karte einer Reise, oder ändert dort Stationen, berechnet die App nacheinander alle Tage, deren `input_key` nicht mehr passt. Hat ein Tag keine zwei Stationen mit Koordinaten mehr, wird seine Route gelöscht. Schlägt eine Berechnung fehl, bleibt der Tag bei der Luftlinie; neuer Versuch beim nächsten Öffnen, nicht in einer Schleife.

### Schotter-Alternative

„Schotter“ heißt: öffentliche Wege und Waldwege, die in OpenStreetMap für Kraftfahrzeuge freigegeben beziehungsweise nicht gesperrt sind. Die App berechnet je Tag zusätzlich die jeweils andere Variante (mit oder ohne Bevorzugung solcher Wege) und zeigt sie nur, wenn sie spürbar abweicht: gestrichelt auf der Karte, mit Kilometern, Fahrzeit und „Befahrbarkeit vor Ort prüfen (Schranken, Maut, Sperrungen)“. „Diese nehmen“ tauscht Haupt- und Alternativroute. Der Dienst bevorzugt solche Wege nur leicht; an manchen Tagen wird es deshalb keine Alternative geben.

### Anzeige

- Übersicht und Tagesplan je Tag: „312 km · 4 Std. 40 Min. · mit Fähre“. Ohne passende Route: Kilometer mit dem Zusatz „Luftlinie“. Summen nennen, wenn ein Teil Luftlinie ist.
- Tagesplan je Tag: Schalter „Fähre vermeiden“. Gibt es keinen Landweg, steht dort „Fähre nötig“.
- Stationen ohne Position werden beim Tag genannt.
- An der Route steht, womit gerechnet wurde („Höhe 2,85 m inkl. Reserve“) und: „Höhen nur, soweit in der Karte eingetragen. Schilder gehen vor.“
- Findet der Dienst mit diesen Maßen keinen Weg, steht das beim Tag; es wird nicht ersatzweise ohne Maße gerechnet.
- Karte (auch in der Übersicht): Ein Tag mit passender Route zeigt die Straße, sonst die gerade Linie, nie beides. Veraltete berechnete Routen werden nirgends gezeichnet.
- Importierte GPX-Strecken bleiben eine zusätzliche Linie. Sie zählen nie für Tageskilometer oder Fahrzeit.
- Fahrzeiten sind als Schätzung ohne Pausen und Fährenwartezeit beschriftet.

### Adresssuche

Im Ortsformular steht oben „Suchen“: ab 3 Zeichen, nach kurzer Tipppause. Ein Treffer füllt Koordinaten, Adresse, Land und, falls leer, den Namen. Alles bleibt von Hand änderbar. Ohne Netz ist das Feld deaktiviert und sagt warum.

### Offline-Karten

`tripLegs` nimmt gespeicherte Routen schon auf, lädt aber zusätzlich immer die geraden Verbindungen. Verbindungen, die eine passende berechnete Route des Tages abdeckt, entfallen künftig; GPX-Strecken werden wie bisher zusätzlich geladen. Schon gespeicherte Karten melden sich über den bestehenden Aktualisieren-Weg.

## Prüfen

- Zuerst ein kurzer Versuch gegen den echten Valhalla-Server: Wirkt die Höhe an einer bekannten niedrigen Durchfahrt, entstehen Schotter-Alternativen? Trägt eines von beiden nicht, zurück zu toby.
- Einheitentests: Wegpunkte, wirksame Fahrzeugwerte, `input_key`, Vereinfachung, Summen mit gemischten Quellen, `tripLegs`.
- Route Handler mit nachgestellter Antwort des Anbieters: ohne Sitzung 401, falsche Eingabe 400, Limit 429, Ausfall 503.
- Datenbanktests für die neuen Spalten und die Rechte; Browsertest mit abgefangenen Anfragen.
- Einmal echt gegen beide Dienste, mit einer öffentlichen Beispielstrecke mit Fähre.

## Was dafür nötig ist

- Ein kostenloses Geoapify-Konto und ein Schlüssel, den toby selbst einträgt: in der Cloud-Umgebung zum Testen, später bei Netlify. Er gehört nicht in den Chat.
- Freigabe von `api.geoapify.com` und `valhalla1.openstreetmap.de` in der Cloud-Umgebung.

## Dem Bau überlassen

Genaue Gestaltung der Zeilen und des Suchfelds, Aufteilung der Module, Verhalten bei gleichzeitigem Einfügen derselben Route.
