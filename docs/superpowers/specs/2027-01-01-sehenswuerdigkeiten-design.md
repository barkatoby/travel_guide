# Entwurf: Sehenswürdigkeiten mit Karte und Fotos

Stand: 2027-01-01. Anlass: Eine Liste der Sehenswürdigkeiten mit Link auf die Karte und Fotos, um zu sehen, was interessant ist und ob es zur Route passt. Vorgabe: keine Kosten.

## Wege

1. Nur gespeicherte Orte zeigen. Schnell, findet aber nichts Neues.
2. **Gewählt:** Gespeicherte Orte und neue Funde entlang der Tagesstrecke. Die Wahl traf die Projektkoordination, sie ist leicht zu ändern.

## Verhalten

- Neuer Bereich „Sehenswürdigkeiten“ je Reise. Auswahl eines Reisetags; gesucht wird entlang seiner Straßenroute, ohne Route entlang seiner Stationen.
- Gespeicherte Ziele der Reise (Sehenswürdigkeit, Natur, Aktivität) stehen immer dabei, auch ohne Verbindung.
- Je Eintrag: Art, Abstand zur Strecke (Luftlinie), Tag, Foto, Karte, Wikipedia-Link, Vormerken, „Fahrweg berechnen“.
- Vorgabe „Kleinkram ausblenden“: Funde mit Wikidata- oder Wikipedia-Eintrag sowie Wasserfälle und Aussichten. Abschaltbar. Nur nach Einträgen zu filtern, ließ in einer Probe bei Odda von 36 Funden einen übrig.
- Fotos: zuerst das zum Ort gehörende Bild (Wikidata, Eigenschaft P18). Sonst Bilder aus 300 m Umkreis von Wikimedia Commons, als „Aus der Umgebung“ gekennzeichnet. Urheber und Lizenz stehen unter jedem Bild.

## Technik

- Suche: `POST /api/places/along` fragt Geoapify Places in Kreisen entlang der Strecke (höchstens 30 Anfragen, 20 je Konto und Stunde).
- Fotos lädt der Browser direkt von Wikimedia, erst wenn ein Eintrag sichtbar wird. Neu in der CSP: `www.wikidata.org`, `commons.wikimedia.org`, `upload.wikimedia.org`.
- Keine Migration. Beim Vormerken wird der Wikidata-Eintrag als Quelle gespeichert, damit das passende Foto erhalten bleibt.

## Nicht enthalten

Bewertungen (ADR 0013), Fotos ohne Verbindung, automatisches Einplanen in einen Tag.

## Schritte

1. Domänenregeln mit Tests (Abstand zur Strecke, Suchkreise, Zusammenführen).
2. Suche entlang der Strecke (Dienst, Endpunkt) mit Tests.
3. Bildsuche mit Tests, CSP.
4. Oberfläche, Reiter, Offline-Ansicht, Browsertest.
