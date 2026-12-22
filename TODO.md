# To-dos

Stand: 22.12.2026. Ganz oben stehen die offenen Schritte in der richtigen Reihenfolge, mit **Ich** (Richard, manuell) oder **Claude**. Erledigtes steht ganz unten mit Datum. Details zu den Store-Formularen in [docs/play-store.md](docs/play-store.md).

## Stand in Kürze

- **Google Play:** öffentlich in Produktion, Version 1.3.6 (versionCode 170). Die App liegt im alten Entwicklerkonto (vor dem 13.11.2023), dort gilt keine Pflicht zu 12 Testern über 14 Tage. Kein geschlossener Test, keine Testergruppe. Kennungen bleiben: `com.richardbendler.sportforinstatime` (Android), `com.richardbendler.sportforscreentime` (iOS)
- **App Store:** Version 1.3.8 ist von Apple freigegeben. Bis 22.12. war sie in keinem Land verfügbar und deshalb unsichtbar. Claude hat sie am 22.12. für alle 175 Länder freigeschaltet. Bis sie in der Suche auftaucht, können ein paar Stunden vergehen
- **Webseite:** https://sportforscreentime.bendlerstudios.de (Vorstellung, Impressum, Datenschutz, Support)
- **Apple-Berechtigung Family Controls:** für alle vier Bundle-IDs erteilt, nichts mehr zu beantragen

## Offene Schritte

- [ ] **1. Ich: dem Dienstkonto erlauben, den Store-Eintrag zu ändern** (2 Minuten, vor allem anderen)
  - Warum: Das Dienstkonto `play-console-releases@play-console-access-504713.iam.gserviceaccount.com` darf Releases hochladen, aber keine Texte und Testerlisten ändern. Der englische Store-Eintrag enthält zurzeit einen deutschen Text, und einen deutschen Eintrag gibt es gar nicht. Die neuen Texte sind fertig
  - Play Console (https://play.google.com/console) → links unten **Nutzer und Berechtigungen** → in der Liste `play-console-releases@…` anklicken → Tab **App-Berechtigungen** → bei **Sport for Screen Time** (und bei **The One – Trinkspielbar**, gleich mit erledigen) auf den Stift bzw. „Berechtigungen bearbeiten“
  - Zusätzlich anhaken: **„App-Präsenz im Play Store verwalten“** (heißt manchmal „Store-Eintrag verwalten“) und **„Test-Tracks verwalten und Testerlisten bearbeiten“**
  - Unten **Anwenden** → oben **Änderungen speichern**
  - Claude Bescheid sagen. Claude spielt dann die Texte auf Deutsch und Englisch ein (`play_listing.py sport`)

- [ ] **2. Ich: Datenschutz-URL in der Play Console umstellen** (1 Minute)
  - Play Console → Sport for Screen Time → links **Richtlinien und Programme → App-Inhalte** → **Datenschutzerklärung** → „Verwalten“
  - Eintragen: `https://sportforscreentime.bendlerstudios.de/datenschutz` → **Speichern**
  - Die alte Adresse unter blankiball.de funktioniert noch, es ist also nicht dringend, aber so ist alles an einer Stelle

- [ ] **3. Claude: Android 1.3.8 bauen, in den internen Test geben; Produktion nach deinem OK**
  - Der erste lokale Build am 22.12. ist an einem Netzwerkfehler in WSL gescheitert (`bad_record_mac`, versionCode 173 verbraucht). Claude hat die TLS-Einstellung jetzt global für Gradle gesetzt und baut neu
  - Danach Emulator-Durchlauf, interner Test, dann nach deinem OK in die Produktion

- [ ] **4. Ich: App-Datenschutz bei Apple prüfen** (1 Minute)
  - App Store Connect → Sport for Screen Time → links **App-Datenschutz**. Dort muss stehen: **„Keine Daten erfasst“**. Falls nicht: „Bearbeiten“ → „Nein, wir erfassen keine Daten“ → Speichern → **Veröffentlichen**

- [ ] **5. Claude, mit der nächsten iOS-Version:**
  - Datenschutz- und Support-URL bei Apple auf die neue Webseite umstellen (geht erst mit einer neuen Version, Apple sperrt das Feld bei veröffentlichten Versionen)
  - Die Texte für Fotos und Standort („wird nicht genutzt“) aus `app.json` entfernen. Apple lehnt solche Texte manchmal ab. Bei 1.3.8 ging es gut, deshalb nicht dringend
  - Kostet einen iOS-Cloud-Build (15 im Monat für alle drei Apps zusammen). Claude fragt vorher. Am besten zusammen mit der nächsten echten Änderung

## Auf echten Handys testen (im Emulator nicht möglich)

- [ ] **iPhone:** In ein paar Stunden im App Store nach „Sport for Screen Time“ suchen. Taucht die App auf und lässt sie sich installieren?
- [ ] **iPhone:** App auswählen, Bildschirmzeit-Freigabe bestätigen, Guthaben aufbrauchen. Greift die Sperre? Kommt die Benachrichtigung, wenn die Zeit fast weg ist?
- [ ] **Android ab 1.3.8:** Prozentuale Veränderung der Tagessumme bei den letzten Sets, Sperrbildschirm-Hinweis
- [ ] **Android:** Kamera-Zählung von Liegestützen auf einem echten Gerät

---

## Erledigt

- **22.12.2026** Claude: Stand in beiden Stores erfasst. Google: in Produktion. Apple: 1.3.8 freigegeben, Family Controls für alle Bundle-IDs erteilt
- **22.12.2026** Claude: App bei Apple in allen 175 Ländern verfügbar geschaltet (vorher in keinem Land)
- **22.12.2026** Claude: Webseite https://sportforscreentime.bendlerstudios.de live: Vorstellung mit Store-Knöpfen, Impressum, Datenschutz (deutsch und englisch), Support. Statisch in Apache, `/var/www/sportforscreentime.bendlerstudios.de`, Vhost `15-…`, Zertifikat von Let's Encrypt
- **22.12.2026** Claude: Store-Angaben und Fragebogen-Antworten in `docs/play-store.md`, Grafiken in `docs/store/`
- **22.12.2026** Claude: Neue Store-Texte für Google Play (de, en) geschrieben, warten auf Schritt 1

## Anleitungen

### Webseite aktualisieren

Die Seiten erzeugt `C:\Users\richa\.pubology\store-tools\apps\site.py sport website`. Danach hochladen nach `/var/www/sportforscreentime.bendlerstudios.de` auf dem Server (macht Claude).
