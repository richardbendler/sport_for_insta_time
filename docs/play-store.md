# Sport for Screen Time: Angaben für Google Play und den App Store

Stand 22.12.2026. Was die App tatsächlich tut (geprüft im Code): kein Konto, kein Server, keine Werbung, keine Analyse- oder Absturz-SDKs von Drittanbietern. Alles liegt lokal (AsyncStorage, Android-SharedPreferences, iOS-App-Group). Kamera-Bilder werden nur auf dem Gerät ausgewertet (Pose-Erkennung), Sprache über die Spracherkennung des Betriebssystems. Benachrichtigungen sind nur lokal.

## Links

- Webseite: https://sportforscreentime.bendlerstudios.de
- Datenschutz: https://sportforscreentime.bendlerstudios.de/datenschutz (englisch: `/privacy`)
- Support: https://sportforscreentime.bendlerstudios.de/support
- Impressum: https://sportforscreentime.bendlerstudios.de/impressum
- Die alten Seiten unter `blankiball.de/_Datenschutzerklaerungen/` funktionieren noch. Sie stehen bei Apple, bis die nächste Version die neuen Adressen bekommt

## Google Play: App-Inhalte

Die App ist schon in Produktion, die Formulare sind also schon einmal ausgefüllt. Bitte nur prüfen:

- **Datenschutzerklärung:** auf https://sportforscreentime.bendlerstudios.de/datenschutz umstellen
- **App-Zugriff:** alle Funktionen ohne Anmeldung
- **Anzeigen:** Nein
- **Zielgruppe:** 13 und älter (nicht für Kinder gedacht, wegen Bedienungshilfe und App-Sperre)
- **Nachrichten-App, Behörden-App, Finanzen:** Nein. **Gesundheit:** „Fitness“ ankreuzen, falls gefragt (Trainingszählung), keine medizinischen Funktionen
- **Konto löschen:** entfällt, keine Konten

### Datensicherheit

- „Erhebt oder teilt deine App erforderliche Nutzerdaten?“ **Nein**
- Begründung, falls Google nachfragt: Kamera und Mikrofon werden nur auf dem Gerät verarbeitet, nichts verlässt das Gerät. Die Bedienungshilfe liest nur den Paketnamen der Vordergrund-App, um die Sperre auszulösen

### Berechtigungserklärungen

- **Bedienungshilfen (Accessibility Service):** ist schon erklärt und genehmigt (sonst wäre die App nicht in Produktion). Bei Rückfragen von Google ist dieser Text passend:
  > Sport for Screen Time ist eine App zur digitalen Selbstkontrolle. Nutzer wählen selbst Apps aus, deren Nutzung sie einschränken wollen, und verdienen sich Zeit für diese Apps durch Sport. Der Bedienungshilfe-Dienst erkennt ausschließlich, welche App gerade im Vordergrund ist (Paketname), und zeigt eine Sperrseite, wenn die verdiente Zeit aufgebraucht ist. Er liest keine Bildschirminhalte, speichert nichts außerhalb des Geräts und überträgt keine Daten. Vor dem Einschalten zeigt die App einen eigenen Hinweis, der den Zweck erklärt, und der Nutzer muss den Dienst in den Systemeinstellungen selbst aktivieren.
- **Nutzungszugriff (`PACKAGE_USAGE_STATS`):** braucht kein eigenes Formular in der Play Console, nur die Erklärung in der App
- **`QUERY_ALL_PACKAGES`:** nicht verwendet (nur `<queries>` für Launcher-Apps), kein Formular nötig
- **Overlay (`SYSTEM_ALERT_WINDOW`):** nicht verwendet

### Einstufung (IARC)

Kategorie „Gesundheit & Fitness“ bzw. „Produktivität“. Alle Fragen zu Gewalt, Sexualität, Sprache, Drogen, Glücksspiel: Nein. Keine Interaktion zwischen Nutzern, kein Standort, keine Käufe.

## App Store Connect: App-Datenschutz

- „Erfasst du oder deine Drittanbieter Daten aus dieser App?“ **Nein, wir erfassen keine Daten**
- Stand: Die App ist schon veröffentlicht, die Angabe ist also gesetzt. Nur prüfen, dass dort „Keine Daten erfasst“ steht

## Apple: Family Controls

Die Berechtigung „Family Controls (Distribution)“ ist für alle vier Bundle-IDs erteilt (geprüft am 22.12.2026 per API): `com.richardbendler.sportforscreentime` sowie `.ActivityMonitor`, `.ShieldAction`, `.ShieldConfiguration`. Nichts mehr zu beantragen.

## Grafiken

- Symbol 512 × 512: `docs/store/icon-512.png`
- Vorabgrafik 1024 × 500: `docs/store/feature-1024x500.png`
