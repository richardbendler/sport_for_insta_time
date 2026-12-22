# To-dos

Stand: 22.12.2026. Ganz oben stehen die offenen Schritte in der richtigen Reihenfolge, mit **Ich** (Richard, manuell) oder **Claude**. Erledigtes steht ganz unten mit Datum. Details zu den Store-Formularen in [docs/play-store.md](docs/play-store.md).

## Stand in Kürze

- **Google Play:** öffentlich in Produktion, Version 1.3.6 (versionCode 170). Sie ist im Konto „BendlerStudios“ schon in Produktion, deshalb braucht es keinen 12-Tester-Test mehr. Kein geschlossener Test, keine Testergruppe. Kennungen bleiben: `com.richardbendler.sportforinstatime` (Android), `com.richardbendler.sportforscreentime` (iOS)
- **App Store:** Version 1.3.8 ist von Apple freigegeben. Bis 22.12. war sie in keinem Land verfügbar und deshalb unsichtbar. Claude hat sie am 22.12. für alle 175 Länder freigeschaltet. Bis sie in der Suche auftaucht, können ein paar Stunden vergehen
- **Webseite:** https://sportforscreentime.bendlerstudios.de (Vorstellung, Impressum, Datenschutz, Support)
- **Apple-Berechtigung Family Controls:** für alle vier Bundle-IDs erteilt, nichts mehr zu beantragen

## Offene Schritte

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
- **22.12.2026** Claude: Neue Store-Texte für Google Play eingespielt: deutscher Eintrag neu, englischer Eintrag jetzt wirklich auf Englisch, Kontakt-Webseite auf sportforscreentime.bendlerstudios.de. Google prüft die Änderung noch

## Anleitungen

### Webseite aktualisieren

Die Seiten erzeugt `C:\Users\richa\.pubology\store-tools\apps\site.py sport website`. Danach hochladen nach `/var/www/sportforscreentime.bendlerstudios.de` auf dem Server (macht Claude).
