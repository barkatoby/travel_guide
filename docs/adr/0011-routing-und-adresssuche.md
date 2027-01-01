# 0011: Straßenrouten von Valhalla, Adresssuche von Geoapify

- Status: angenommen
- Datum: 2026-12-29

## Kontext

Die App rechnete mit Luftlinie und verlangte Koordinaten von Hand. Routen sollen nach den Maßen des eigenen Fahrzeugs berechnet werden, ohne Kosten. Geoapify kennt nur feste Lkw-Klassen, openrouteservice prüft die Höhe nur im Lkw-Profil, der freie Tarif von Stadia Maps erlaubt kein dauerhaftes Speichern, HERE verlangt ein Firmenkonto mit ungeklärten Bedingungen.

## Entscheidung

- Routen: öffentlicher Valhalla-Server des FOSSGIS e.V. Sein Pkw-Profil prüft `maxheight` und `maxwidth`.
- Adresssuche: Geoapify, kostenloser Tarif.
- Beide nur über eigene Route Handler mit Sitzungsprüfung. Ergebnisse liegen in `routes` und sind damit offline verfügbar.
- Schotter-Alternative: die kürzeste Route (`shortest`), gezeigt ab 2 km mehr unbefestigter Strecke. Die Einstellung `use_tracks` des Dienstes änderte in Versuchen in fünf Gegenden nichts.

## Geprüft am 29.12.2026

An einer Brücke mit rund 3,8 m Durchfahrt führt die Route bei 3,5 m hindurch und bei 4,0 m außen herum. `use_ferry = 0` umfährt eine Fähre. Die Streckenauswertung nimmt höchstens 200 km je Anfrage, die App teilt längere Strecken.

## Folgen

- Der Server wird von Freiwilligen betrieben: höchstens eine Anfrage je Sekunde, keine Zusage. Fällt er aus, bleibt die Luftlinie. Ein Tag braucht bis zu vier Anfragen oder mehr, eine ganze Reise also einige Minuten im Hintergrund.
- Der Abstand zwischen Anfragen gilt je Serverinstanz.
- Höhen zählen nur, soweit sie in OpenStreetMap stehen. Länge, Gewicht und Waldwege beeinflussen die Route nicht.
- Die Registrierung ist offen; fremde Konten können die Kontingente belasten. Begrenzt wird je Konto (200 Routen, 300 Suchen je Stunde), je Anfrage auf 3000 km Luftlinie und die Warteschlange auf 20, jeweils je Serverinstanz.
- Eine duplizierte Reise übernimmt Fahrzeug und Schalter nicht.

## Nachtrag 01.01.2027: Seewege

Beginnt ein Tag woanders, als der vorige endete, fragt die App denselben Dienst nach einem Weg mit Vorrang für Fähren. Liegt er zu mindestens 80 % auf dem Wasser, wird er als Überfahrt gespeichert (`routes`, eigene Kennung je Ankunftstag) und ist damit offline da, sonst bleibt die Luftlinie. Der Verlauf stammt aus den Fährlinien in OpenStreetMap und kann vom Fahrplan abweichen. „Fähren vermeiden“ wird bei Varianten mit `shortest` nachgeprüft, weil der Dienst den Wunsch dort missachtet.
