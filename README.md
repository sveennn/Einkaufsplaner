# Einkaufsplaner

**Android · Version 1.3 · Schweiz**

Was kostet mein Einkauf, wenn ich die benötigte Menge und die Packungsgrössen berücksichtige? Der Einkaufsplaner verbindet eine Einkaufsliste mit dem Preisvergleich bei **Lidl, Coop und Migros**. Im Laden sortiert er die Produkte nach Abteilung und zeigt, was noch fehlt.

**[Einkaufsplaner.apk herunterladen](https://github.com/sveennn/Einkaufsplaner/raw/refs/heads/main/Einkaufsplaner.apk)** · Ab Android 8.0 · [Quellcode](app/)

| Einkaufsliste | Preisabfrage | Im Laden |
| --- | --- | --- |
| ![Einkaufsliste mit Eingabe für Produkt, Menge und Einheit](bilder/liste.png) | ![Laufende Suche mit neun Shopabfragen und Filtern für die drei Läden](bilder/suche.png) | ![Einkaufsfortschritt mit einem abgehakten Artikel und CHF 8.50 Beispieltotal](bilder/total.png) |

*Originalaufnahmen der veröffentlichten APK im Android-11-Emulator. Beim Test lieferten die drei Shops keine verwertbaren Preise. Alle sichtbaren CHF-Beträge sind manuell eingetragene Beispiele und keine aktuellen Ladenpreise.*

## Vom Einkaufszettel zum Warenkorb

1. **Liste erstellen.** Produkt, Menge und Einheit eintragen und auf **Produkt hinzufügen** tippen. Neben Packungen, Stück, Gewicht und Volumen unterstützt die App auch Rollen und Waschgänge.
2. **Einkauf starten.** Die App fragt die drei Sortimente ab. Für Spaghetti, Cherrytomaten und Parmesan ergeben sich neun Produkt-Shop-Kombinationen. Eine laufende Suche lässt sich stoppen. Bereits gefundene Preise bleiben erhalten.
3. **Treffer prüfen.** Unter **Ähnliche Produkte** lassen sich Alternativen prüfen. Der Stern speichert einen Shopartikel als Favoriten. Passende Favoriten mit aktuellem Angebot erhalten bei der nächsten Suche Vorrang.
4. **Im Laden abhaken.** Die Liste ist nach Abteilungen gruppiert. Über die Ladenfilter lässt sich der Einkauf auf einen Anbieter eingrenzen. **Nur offene** blendet erledigte Positionen aus. Das Total berücksichtigt weiterhin die abgehakten Artikel des gewählten Ladens.

## Wie die App Mengen vergleicht

Für **750 g Spaghetti** braucht es zwei Packungen à 500 g. Bei einem angenommenen Preis von CHF 1.20 pro Packung rechnet die App mit **CHF 2.40**. So lässt sich das Angebot mit einer einzelnen 1-kg-Packung vergleichen. Bei loser Ware schätzt die App den Preis anhand des benötigten Gewichts und kennzeichnet ihn mit ≈.

Fehlt ein Preis, zeigt die App ein **Zwischentotal** und die Anzahl der Artikel mit bekanntem Preis. Verfügbarkeit und Filialpreise können von den Onlineangaben abweichen.

## Wenn die Preisabfrage offenbleibt

| Alternativen prüfen | Preis selbst ergänzen |
| --- | --- |
| <img src="bilder/alternativen.png" width="310" alt="Einzelne Suche wiederholen, manuell erfassen oder direkt im Shop suchen"> | <img src="bilder/beispiel.png" width="310" alt="Manuelle Eingabe des Beispielpreises von CHF 2.50 für Cherrytomaten"> |

Über **Ähnliche Produkte** kann man die Suche für einen einzelnen Artikel wiederholen, die Shopseite öffnen oder **Laden oder Preis manuell erfassen** wählen. Das Preisfeld erwartet den Gesamtpreis für die benötigte Menge.

Im Beispiel ergeben Cherrytomaten für CHF 2.50, Parmesan für CHF 4.20 und Spaghetti für CHF 1.80 zusammen **CHF 8.50**. Nach dem ersten Häkchen bleibt das Total gleich. Der Fortschritt wechselt auf **1 / 3 abgehakt**.

## Liste pflegen und wiederverwenden

| Eintrag bearbeiten | Erneut hinzufügen |
| --- | --- |
| <img src="bilder/bearbeiten.png" width="310" alt="Produkt, Menge, Einheit und Abteilung ändern"> | <img src="bilder/voll.png" width="310" alt="Bereits gekaufte Cherrytomaten als Vorschlag über der Liste"> |

Über den Stift lassen sich Menge und Einheit korrigieren oder die automatische Abteilungswahl überschreiben. Frühere Einkäufe erscheinen unter **Erneut hinzufügen**. Mit dem Plus landet ein vorgeschlagener Artikel wieder auf der Liste. Über das Info-Symbol lässt sich der Bildschirm während des Einkaufs wach halten.

## Technik und Daten

- [Android-App](app/java/MainActivity.java) · Java und WebView verbinden die Benutzeroberfläche mit dem lokalen Speicher und den Shopabfragen. Die Liste und die Produktauswahl bleiben auf dem Gerät.
- [Shopanbindung](app/java/ShopCatalog.java) · Beim Preisvergleich sendet die App die gesuchten Produktnamen an die Händler. Die Abfragen benötigen Internetzugang und hängen von der Erreichbarkeit und dem Aufbau der Shopseiten ab.
- [Vergleichslogik](app/assets/model.js) · JavaScript bewertet die Suchtreffer, gleicht Einheiten ab und berechnet den benötigten Packungsumfang.
- [Oberfläche](app/assets/) · HTML, CSS und JavaScript für Liste, Filter, Favoriten und Einkaufsfortschritt.

## Installation und Build

Die verlinkte APK auf dem Android-Gerät herunterladen und öffnen. Für einen eigenen Build enthält das Repository ein [Build-Skript](build.sh). Es verwendet das Android SDK mit den Plattformen 28 und 36.1, die Build-Tools 28.0.3 und 36.0.0 sowie ein JDK. Das Skript lädt jsoup 1.18.3, prüft dessen Prüfsumme und signiert die APK mit einem lokalen Schlüssel.
