# Einkaufsplaner

**Einkäufe planen, Packungsgrössen vergleichen und Artikel abhaken · Android 1.3**

Der Einkaufsplaner verbindet eine Einkaufsliste mit Preisabfragen bei **Lidl, Coop und Migros** in der Schweiz. Er rechnet mit der benötigten Menge und ordnet die Liste im Laden nach Abteilungen.

**[APK herunterladen](https://github.com/sveennn/Einkaufsplaner/raw/refs/heads/main/Einkaufsplaner.apk)** · Android 8.0 oder neuer · [Quellcode](app/)

## Funktionen und Ablauf

| Einkaufsliste | Preisabfrage | Im Laden |
| --- | --- | --- |
| <img src="bilder/liste.png" width="230" alt="Eingabe für Produkt, Menge und Einheit"> | <img src="bilder/suche.png" width="230" alt="Laufende Suche mit neun Shopabfragen für drei Produkte"> | <img src="bilder/total.png" width="230" alt="Einkauf mit einem abgehakten Artikel und einem Beispieltotal von CHF 8.50"> |

1. **Liste erstellen.** Produkt, Menge und Einheit eintragen. Die App unterstützt unter anderem Packungen, Stück, Gewicht und Volumen.
2. **Einkauf starten.** Die App fragt die drei Sortimente ab. Für drei Artikel ergeben sich neun Produkt-Shop-Kombinationen. Eine laufende Suche lässt sich stoppen. Bereits gefundene Preise bleiben erhalten.
3. **Treffer prüfen.** Über **Ähnliche Produkte** sind Alternativen, eine erneute Einzelabfrage und die direkte Shopsuche erreichbar. Mit dem Stern lässt sich ein Shopartikel als Favorit speichern.
4. **Im Laden abhaken.** Die Liste lässt sich nach Laden und offenen Positionen filtern. Das Total berücksichtigt auch die abgehakten Artikel des gewählten Ladens.

### Bedarf und Packungsgrösse vergleichen

Für 750 g Spaghetti braucht es zwei Packungen à 500 g. Bei CHF 1.20 pro Packung ergibt das **CHF 2.40**. So lässt sich der Gesamtpreis mit dem Preis einer einzelnen 1-kg-Packung vergleichen. Bei loser Ware schätzt die App den Preis für die benötigte Menge und markiert ihn mit ≈.

Fehlt ein Preis, zeigt die App ein **Zwischentotal** mit der Anzahl der Artikel mit bekanntem Preis. Onlinepreise und Verfügbarkeit können von den Filialangaben abweichen.

### Preise ergänzen und die Liste wiederverwenden

| Alternativen | Manueller Beispielpreis | Eintrag bearbeiten | Erneut hinzufügen |
| --- | --- | --- | --- |
| <img src="bilder/alternativen.png" width="195" alt="Optionen für Einzelabfrage, manuelle Eingabe und Shopsuche"> | <img src="bilder/beispiel.png" width="195" alt="Manuelle Eingabe von CHF 2.50 für Cherrytomaten"> | <img src="bilder/bearbeiten.png" width="195" alt="Menge, Einheit und Abteilung eines Eintrags ändern"> | <img src="bilder/voll.png" width="195" alt="Bereits gekaufte Cherrytomaten erneut zur Liste hinzufügen"> |

Die manuelle Preiseingabe erwartet den Gesamtpreis für die benötigte Menge. Cherrytomaten für CHF 2.50, Parmesan für CHF 4.20 und Spaghetti für CHF 1.80 ergeben im Beispiel **CHF 8.50**. Nach dem ersten Häkchen bleibt das Total gleich und der Fortschritt wechselt auf **1 / 3 abgehakt**.

Über den Stift lassen sich Menge, Einheit und Abteilung ändern. Frühere Einkäufe erscheinen unter **Erneut hinzufügen**. Das Info-Symbol bietet die Option, den Bildschirm während des Einkaufs wach zu halten.

## Eingesetzte Technologien

| Technologie | Einsatz im Projekt |
| --- | --- |
| [Java und Android WebView](app/java/MainActivity.java) | Android-App, Einbettung der Oberfläche, lokaler Speicher und Aufrufe der Shopabfragen. |
| [HTML, CSS und JavaScript](app/assets/) | Oberfläche für Liste, Filter, Favoriten und Einkaufsfortschritt. |
| [JavaScript-Vergleichslogik](app/assets/model.js) | Treffer bewerten, Einheiten abgleichen und die erforderliche Packungszahl berechnen. |
| [HTTPS, JSON und jsoup 1.18.3](app/java/ShopCatalog.java) | Shopabfragen und Auswertung der Produktdaten aus den Webangeboten der Händler. |
| [Android SDK und JDK](build.sh) | Erstellen und lokales Signieren der APK über ein Bash-Skript. |

Die Liste und die Produktauswahl bleiben auf dem Gerät. Bei der Preisabfrage sendet die App die gesuchten Produktnamen an die jeweiligen Händler.

## Mein Beitrag und Lernweg

Ich habe den Einkaufsablauf vorgegeben, die drei Händler ausgewählt und festgelegt, wie man Produkte im Laden filtert, sortiert und abhakt. Bei Einträgen ohne Treffer habe ich eine erneute Suche ohne Mengenangabe vorgeschlagen. Codex hat mich bei der technischen Umsetzung und beim APK-Build unterstützt.

Beim Projekt habe ich gelernt, Packungspreis und Gesamtpreis für den tatsächlichen Bedarf auseinanderzuhalten. Der Test im Android-Emulator hat gezeigt, wie wichtig eine erneute Suche und eine manuelle Eingabe sind, wenn eine Shopabfrage ohne Preis bleibt.

## Projektstand

Die Screenshots stammen aus Version 1.3 im Android-11-Emulator. Bei allen neun Abfragen, je drei für Lidl, Coop und Migros, meldete die App einen Netzwerkfehler. Dadurch konnten keine Live-Preise angezeigt werden. Die genaue Ursache der Netzwerkfehler blieb im Test offen. Die sichtbaren CHF-Beträge sind manuell eingegebene Beispielpreise.

Für einen eigenen Build benötigt [build.sh](build.sh) ein JDK, die Android-SDK-Plattformen 28 und 36.1 sowie die Build-Tools 28.0.3 und 36.0.0. Das Skript prüft den Download von jsoup 1.18.3 und signiert die APK mit einem lokalen Schlüssel.
