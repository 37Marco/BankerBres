# BankerBres

BankerBres ist ein deutschsprachiges Multiplayer-Börsenspiel für beliebige Unternehmen und Marken. Ein Laptop übernimmt als autoritativer Host die Spiellogik und zeigt das Börsenterminal auf dem Beamer. Die Teilnehmenden treten mit ihren Smartphones anonym über Firebase bei, handeln Aktien eines fiktiven Unternehmens und stimmen über zehn Entscheidungen ab.

Die Anwendung benötigt im Betrieb keinen eigenen Server: Die statischen Dateien liegen auf GitHub Pages, Firebase Anonymous Authentication verwaltet die Sitzungen und die Firebase Realtime Database synchronisiert und speichert die Partie. Der lokale Demo-Modus funktioniert auch ohne Firebase-Konfiguration und schreibt keine Produktionsdaten.

## Spiel in Kürze

- 2 bis 20 Personen spielen; der Host belegt keinen Spielerplatz.
- Jede Person startet mit 1'000 Aktien, CHF 0 Bargeld und damit CHF 1'000'000 Vermögen bei einem Startkurs von CHF 1'000.
- Die gesamte Aktienzahl ist konstant: `Spielerzahl × 1'000`. Verkaufte Aktien gelangen in den Marktbestand und können von anderen Personen gekauft werden.
- Es gibt genau zehn unterschiedliche Unternehmensereignisse. Die letzte Runde verwendet ein besonderes finales Ereignis.
- Jede Person hat genau eine Stimme – unabhängig vom Aktienbesitz. Die eigene Stimme kann bis zum Abschluss der Runde geändert werden.
- Stimmen und Folgen bleiben bis zum Abschluss geheim. Bei Gleichstand entscheidet ein dauerhaft gespeicherter, deterministischer Zufallsentscheid zwischen den führenden Optionen.
- Der Handel bleibt während Entscheidungen und Ergebnisanzeigen offen. Erst die Konsequenz der zehnten Runde schliesst die Börse atomar.
- Gewonnen hat die Person mit dem höchsten Schlussvermögen aus Bargeld plus Aktienwert. Zusätzlich werden humorvolle Auszeichnungen vergeben.

Short Selling, Kredite, negative Kontostände und Bruchteile von Aktien sind ausgeschlossen. Es ist ausdrücklich erlaubt, alle Aktien zu verkaufen, schlechte Entscheide zu unterstützen und später günstiger zurückzukaufen.

## Architektur

| Bereich | Aufgabe |
| --- | --- |
| `src/config/` | Unternehmens-, Spiel- und Ereigniskonfiguration |
| `src/domain/` | Deterministische Spiellogik, Event Engine, Trading-Kurve und Rangliste |
| `src/firebase/` | Firebase-Initialisierung, Repository, Request-Warteschlange und Host-Lease |
| `src/app/` | Hash-Routing, Live-Projektionen und Host-/Spieler-Integration |
| `src/demo/` | Lokale Partie mit simulierten Spielern |
| `src/components/`, `src/pages/`, `src/styles/` | Mobile Spieleransicht und Beamer-Terminal |
| `tests/domain/` | Spiellogik, Marktmathematik und Vollsimulationen |
| `tests/ui/` | Komponenten- und Interaktionstests |
| `tests/rules/` | Security-Rules-Tests gegen den Realtime-Database-Emulator |
| `tests/e2e/` | Playwright-Smoke-Tests auf Desktop und Smartphone |

Der Host-Browser ist die autoritative Instanz. Smartphones schreiben nur kurzlebige Beitritts-, Kauf-, Verkaufs-, Abstimmungs- oder Wiederherstellungsanfragen. Der Host verarbeitet diese in verbindlicher Reihenfolge, validiert sie mit der Domain-Engine und schreibt öffentliche Projektionen, private Depots und den vollständigen Host-Zustand gemeinsam zurück. Request-IDs, Revisionsnummern und ein Protokoll bereits verarbeiteter Requests verhindern Doppelverarbeitung. Eine erneuerbare Host-Lease reduziert das Risiko zweier gleichzeitig aktiver Host-Tabs.

Die Daten liegen pro Spielcode unter `games/<GAMEID>`:

- `meta`: unveränderliche Host-ID und Schema-Version
- `public`: Kurs, Ereignis, Abstimmungsfortschritt, Chart und öffentlicher Spielstatus
- `private/host`: vollständiger persistierter Domain-Zustand
- `private/players`: einzelne Depots; nur Host und jeweilige Person dürfen lesen
- `private/votes`: geheime Stimmen; nur Host und jeweilige Person dürfen lesen
- `private/identities` und `private/recoveryCodes`: Zuordnung einer anonymen Sitzung zum Depot
- `requests`: kurzlebige Spieleranfragen und deren Resultat
- `host`: Lease und idempotente Request-Verarbeitung
- `presence`: Verbindungsstatus der Geräte

## Voraussetzungen

- Windows 10 oder 11
- [Node.js](https://nodejs.org/) 20.19 oder neuer (Node 22 LTS empfohlen) inklusive npm
- ein moderner Browser; für den Veranstaltungsabend aktuelle Versionen von Chrome, Edge, Safari oder Firefox
- für Security-Rules-Tests zusätzlich ein JDK. Java 21 ist empfohlen; das im Projekt fixierte Firebase CLI 14 funktioniert auch mit älteren unterstützten JDK-Versionen.
- für den Produktivbetrieb ein Firebase-Projekt mit Realtime Database und Anonymous Authentication

Prüfen:

```powershell
node --version
npm --version
java --version
```

Falls PowerShell das Skript `npm.ps1` wegen der Ausführungsrichtlinie blockiert, können alle Befehle unverändert mit `npm.cmd` ausgeführt werden, zum Beispiel `npm.cmd run dev`.

## Installation unter Windows

Im Repository-Verzeichnis:

```powershell
npm install
Copy-Item .env.example .env
```

Eine vorhandene `.env` nicht überschreiben. Die Datei wird durch `.gitignore` ausgeschlossen und darf nicht committed werden.

Ohne ausgefüllte `.env` startet die Anwendung bewusst im Demo-Modus. So lassen sich Oberfläche und Spiellogik vollständig lokal prüfen, ohne eine Firebase-Datenbank zu berühren.

## Firebase einrichten

### 1. Firebase-Dienste prüfen

In der [Firebase Console](https://console.firebase.google.com/):

1. Das Projekt **BankerBres** öffnen.
2. Unter **Authentication → Sign-in method** den Anbieter **Anonymous** aktivieren.
3. Eine **Realtime Database** in `europe-west1` verwenden.
4. Unter **Project settings → General → Your apps** die Konfiguration der registrierten Web-App öffnen.
5. Unter **Authentication → Settings → Authorized domains** für GitHub Pages `37marco.github.io` eintragen. Für lokale Entwicklung `localhost` beziehungsweise `127.0.0.1` zulassen, falls diese Einträge im Projekt fehlen.

Es müssen keine Datenknoten manuell angelegt werden. Die Anwendung erzeugt jede Partie dynamisch.

### 2. `.env` ausfüllen

Die Werte aus der Firebase-Web-App-Konfiguration in `.env` eintragen:

```dotenv
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_DATABASE_URL=https://...europe-west1.firebasedatabase.app
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
```

`VITE_FIREBASE_DATABASE_URL` muss die vollständige URL genau dieser Realtime-Database-Instanz sein. Nach einer Änderung an `.env` den Vite-Entwicklungsserver neu starten.

Die Firebase-Web-Konfiguration ist keine geheime Server-Zugangsinformation und wird beim Build in JavaScript eingebettet. Sie ersetzt die Security Rules aber nicht. Niemals Admin-SDK-Schlüssel, Service-Account-Dateien oder andere private Schlüssel in `.env` oder das Repository legen.

### 3. Security Rules veröffentlichen

1. `database.rules.json` im Repository vollständig öffnen.
2. In der Firebase Console zu **Realtime Database → Rules** wechseln.
3. Den gesamten Inhalt des Editors durch den Inhalt von `database.rules.json` ersetzen.
4. **Publish** wählen.

Die Regeln verweigern standardmässig alle Zugriffe, verhindern das Auflisten aller Partien und erlauben Spielern nur öffentliche Daten, das eigene Depot, die eigene Stimme sowie eigene zulässige Anfragen. Nur die bei der Erstellung gespeicherte anonyme Host-Identität darf den Spielzustand verändern; `hostUid` ist unveränderlich.

Vor dem Veröffentlichen können die Regeln ausschliesslich lokal getestet werden:

```powershell
npm run test:rules
```

Dieser Befehl startet den Realtime-Database-Emulator, lädt `database.rules.json`, führt `tests/rules/database.rules.test.ts` aus und beendet den Emulator wieder. Er greift nicht auf die produktive Datenbank zu. Java muss dafür über `PATH` erreichbar sein. Eine Firebase-Anmeldung ist für die Demo-Projekt-Tests nicht erforderlich; eine entsprechende CLI-Warnung kann ignoriert werden.

## Lokal starten und testen

Entwicklungsserver:

```powershell
npm run dev
```

Die von Vite ausgegebene lokale URL im Browser öffnen. Änderungen werden automatisch übernommen.

Produktionsbuild lokal prüfen:

```powershell
npm run build
npm run preview
```

Im Produktionsmodus verwendet Vite das GitHub-Pages-Unterverzeichnis `/BankerBres/`. Die Preview-URL lautet deshalb typischerweise `http://localhost:4173/BankerBres/`.

### Demo-Modus

Auf der Startseite **Demo mit simulierten Spielern starten** wählen. Sechs Bots stimmen ab, kaufen und verkaufen automatisch. Die Einführung kann übersprungen werden; die Partie läuft anschliessend ohne Firebase durch alle zehn Runden. Der Demostand liegt nur im Browser unter `localStorage` und verändert keine Produktionsdaten.

Für einen kompletten Neustart im Demo-Terminal das Host-Menü öffnen und **Partie zurücksetzen** wählen. Alternativ in den Browser-Entwicklerwerkzeugen den Local-Storage-Eintrag `bankerbres:demo:v1` löschen.

### Automatisierte Prüfungen

```powershell
npm run lint
npm run typecheck
npm test
npm run test:rules
npm run test:e2e
npm run build
```

| Befehl | Inhalt |
| --- | --- |
| `npm test` | Vitest-Domain- und UI-Tests; die Rules-Suite wird ohne Emulator übersprungen |
| `npm run test:rules` | Security Rules im lokalen Realtime-Database-Emulator |
| `npm run test:e2e` | Produktionsbuild plus Playwright-Smoke-Tests in Desktop Chromium und einer iPhone-13-/WebKit-Emulation |
| `npm run test:coverage` | Vitest mit Text- und HTML-Coveragebericht |

Vor dem ersten E2E-Lauf die von Playwright verwalteten Browser für beide Projekte installieren:

```powershell
npx playwright install chromium webkit
```

Playwright startet Build und Preview selbst. Die E2E-Smoke-Tests verwenden den lokalen Demo-Modus und keine produktive Firebase-Datenbank. Der HTML-Bericht wird bei Bedarf unter `playwright-report/` erzeugt.

## Ablauf am Veranstaltungsabend

1. Vorher `npm run build` und alle Tests ausführen; die GitHub-Pages-Seite auf Laptop und mindestens einem Smartphone öffnen.
2. Prüfen, dass die Firebase-Regeln veröffentlicht und Anonymous Authentication aktiviert sind.
3. Den Laptop mit dem Beamer verbinden, Browser-Zoom auf 100 % setzen und Energiesparmodus beziehungsweise automatisches Sperren deaktivieren.
4. Auf der Startseite **Spiel erstellen** wählen und im Host-Menü den Vollbildmodus aktivieren.
5. Die Teilnehmenden scannen den QR-Code oder öffnen den Link und geben einen eindeutigen Anzeigenamen ein. Der Host selbst tritt zusätzlich mit seinem Smartphone bei.
6. Bei mindestens zwei Personen **Partie starten** wählen. Die Einführung läuft automatisch und kann übersprungen werden.
7. Das Spiel verarbeitet die Runden selbstständig. Der Host kann pausieren, eine begonnene Abstimmung vorzeitig schliessen oder abwesende Personen für Abstimmungen aussetzen.
8. Den Host-Tab während der Partie nicht absichtlich schliessen und nicht im privaten Browsermodus verwenden. Ein normaler Refresh stellt die Partie mit derselben persistenten anonymen Sitzung wieder her.

Smartphones dürfen gesperrt oder kurz offline sein. Firebase Auth verwendet lokale Persistenz; bei Rückkehr im selben Browser wird das Depot automatisch zugeordnet. Beim Beitritt wird zusätzlich ein Wiederherstellungscode mit Spieler-ID angezeigt. Diese Angaben vertraulich aufbewahren: Mit ihnen kann das Depot nach Verlust der Browser-Sitzung neu zugeordnet werden, wobei der Code rotiert.

## Unternehmen und Branding anpassen

Beim Erstellen einer Partie werden Markenname, Unternehmensname, Ticker, Herkunft, Beschreibung und Geschichte direkt im Konfigurator erfasst. Zehn Branchen stehen zur Wahl; jede setzt automatisch ein passendes SVG aus `public/industry-icons/`. Eigene Logo- und Produktbild-URLs können diese Auswahl ersetzen.

Eine fertige Konfiguration kann lokal im Browser gespeichert und später wieder geladen werden. Die Partie erhält eine vollständige Kopie der gewählten Inhalte, sodass Host-Neuladen und Spielergeräte dieselbe Marke anzeigen. Die mitgelieferte Nexora-Konfiguration ist vollständig fiktiv.

Nach Änderungen immer `npm run typecheck`, `npm test` und `npm run build` ausführen.

## Spielparameter und Ereignisse anpassen

Grundwerte stehen in [`src/config/game.ts`](src/config/game.ts), unter anderem Startkurs in Rappen, Startaktien, Rundenzahl, Ergebnisdauer, Handelseinfluss sowie minimale und maximale Spielerzahl. Verschiedene Teile der Anwendung und Security Rules setzen derzeit genau zehn Runden voraus; eine Änderung der Rundenzahl verlangt deshalb auch angepasste Regeln und Tests.

Die neutrale Beispielbibliothek liegt in [`src/config/businessEvents.ts`](src/config/businessEvents.ts). Alternativ kann im Konfigurator ein eigener JSON-Katalog eingefügt werden. Ein Ereignis braucht:

- eine eindeutige `id`, Titel und Beschreibung
- zwei bis vier Optionen mit eindeutigen IDs
- mindestens eine Konsequenz pro Option
- Konsequenz-Wahrscheinlichkeiten, die je Option exakt `1` ergeben
- einen prozentualen Kurseffekt
- optional Flags, Voraussetzungen und Folgeereignis-IDs

Texte dürfen `{brandName}`, `{companyName}`, `{industry}`, `{playerName}`, `{otherPlayerName}` und `{origin}` verwenden. Die alten Platzhalter `{beerName}` und `{breweryName}` bleiben für vorhandene Kataloge kompatibel. Genau ein Ereignis muss `finalOnly: true` besitzen. Die Ereignis- und Simulationssuite prüft unter anderem IDs, Wahrscheinlichkeiten, zehn eindeutige Runden und Sackgassen:

```powershell
npm test -- tests/domain/events.test.ts tests/domain/simulations.test.ts
```

## Kursberechnung

Der sichtbare Kurs hängt vom fundamentalen Referenzkurs `B`, der konstanten Gesamtaktienzahl `N`, dem freien Marktbestand `A` und dem Handelseinfluss `k` ab:

```text
P(A) = B × exp(-k × A / N)
```

Ein Verkauf erhöht `A` und senkt damit den Kurs; ein Kauf reduziert `A` und erhöht ihn. Unternehmensentscheide verändern `B` multiplikativ. Bei `+20 %` wird beispielsweise `B` mit `1,2` multipliziert.

Orders werden nicht einfach zum aktuellen Punktkurs abgerechnet, sondern über das Integral der Kurve:

```text
F(A) = -(B × N / k) × exp(-k × A / N)
Kauf von q Aktien:    F(A) - F(A - q)
Verkauf von q Aktien: F(A + q) - F(A)
```

Für `k = 0` gilt ein konstanter Kurs. Geldwerte werden in ganzen Rappen gespeichert. Die Stammfunktionswerte werden vor der Differenz auf Rappen gerundet; dadurch erzeugen ein Verkauf und der unmittelbare Rückkauf derselben Menge ohne Zwischenereignis keinen Rundungsgewinn. Die maximal kaufbare Menge wird per Binärsuche anhand des tatsächlichen Gesamtpreises inklusive eigenem Kurseinfluss bestimmt.

## GitHub Pages veröffentlichen

Vorher sicherstellen, dass `.env` die Produktionswerte enthält und lokal nicht als Git-Änderung erscheint. Dann:

```powershell
npm run deploy
```

Der Befehl erstellt zuerst den Produktionsbuild und veröffentlicht ausschliesslich den Inhalt von `dist/` im Branch `gh-pages`. Es werden weder `.env` noch Quell- oder Schlüsseldateien hochgeladen. Vite setzt den Basis-Pfad auf `/BankerBres/`, und das Hash-Routing hält Ansichten wie `/#/join/ABC123` beim Neuladen funktionsfähig.

Danach im GitHub-Repository unter **Settings → Pages** als Quelle **Deploy from a branch**, Branch `gh-pages` und Ordner `/(root)` wählen. Die erwartete URL ist:

```text
https://37marco.github.io/BankerBres/
```

`npm run deploy` erst ausführen, wenn wirklich veröffentlicht werden soll. Das Projekt enthält absichtlich keinen automatischen Firebase- oder GitHub-Deploy.

## Alte Spielstände löschen

Alte Partien werden nicht automatisch entfernt, damit Resultate und Wiederaufnahme erhalten bleiben. Zum gezielten Löschen:

1. In der Firebase Console **Realtime Database → Data** öffnen.
2. `games` aufklappen und den exakten sechsstelligen Spielcode auswählen.
3. Nur den Knoten `games/<GAMEID>` löschen und bestätigen.

Nicht den gesamten `games`-Knoten löschen, wenn andere Partien erhalten bleiben sollen. Das Löschen ist endgültig; bei Bedarf vorher über die Firebase Console exportieren. Browserseitige Einträge unter `bankerbres:*` enthalten nur Sitzungs- und Demoinformationen und können separat über die Website-Daten des Browsers gelöscht werden.

## Fehlerbehebung

### «Firebase ist noch nicht konfiguriert»

Mindestens eine `VITE_FIREBASE_*`-Variable fehlt oder `VITE_FIREBASE_DATABASE_URL` ist keine gültige URL. `.env` prüfen und `npm run dev` neu starten. Der Demo-Modus bleibt trotzdem verfügbar.

### `PERMISSION_DENIED`

- `database.rules.json` vollständig in der richtigen Realtime-Database-Instanz veröffentlichen.
- Prüfen, ob Anonymous Authentication aktiviert ist.
- Sicherstellen, dass `VITE_FIREBASE_PROJECT_ID` und `VITE_FIREBASE_DATABASE_URL` zum selben Projekt beziehungsweise zur selben Instanz gehören.
- Für einen bestehenden Host muss dieselbe persistente anonyme Browser-Sitzung verwendet werden.

### GitHub Pages zeigt eine leere Seite oder Assets fehlen

Mit `npm run build` prüfen, dass der Build erfolgreich ist. Die Pages-Quelle muss `gh-pages` sein und das Repository muss exakt `BankerBres` heissen; andernfalls den `base`-Wert in `vite.config.ts` anpassen. Eigene Bilder über relative Pfade referenzieren.

### Smartphone kann nicht beitreten

Die öffentliche HTTPS-Seite verwenden, `37marco.github.io` als autorisierte Firebase-Domain eintragen und prüfen, ob die Partie noch in der Lobby ist. Neue Personen können nach dem Spielstart nicht mehr beitreten; bestehende Sitzungen dürfen zurückkehren.

### Host kann nach Refresh nicht fortsetzen

Der Host benötigt dieselbe Firebase-Anonymous-Auth-Sitzung. Keine Website-Daten löschen, keinen privaten Browsermodus verwenden und nicht zu einem anderen Browserprofil wechseln. Ist die Host-Identität endgültig verloren, verhindern die Security Rules absichtlich eine Übernahme; dann muss eine neue Partie erstellt werden.

### Rules-Tests starten nicht

`java --version` prüfen und ein JDK installieren. Danach das Terminal neu öffnen. Belegte Ports 9000 oder 9099 freigeben und `npm run test:rules` erneut ausführen.

### Playwright findet keinen Browser

```powershell
npx playwright install chromium webkit
npm run test:e2e
```

## Sicherheitsgrenzen des vertrauenswürdigen Host-Modells

Die Security Rules schützen vor nicht authentifizierten Zugriffen, fremden Depot- und Stimmenabfragen, direkten Spieler-Manipulationen sowie einer Übernahme der Host-ID. Sie können jedoch keinen kompromittierten oder absichtlich manipulierten Host-Browser neutralisieren. Die anonyme Host-Identität besitzt innerhalb ihrer Partie bewusst umfassende Schreibrechte, weil dort die gesamte Spiellogik ohne Cloud Functions ausgeführt wird.

Die Host-Lease verhindert übliche Doppel-Host-Situationen, ist aber kein kryptografischer Konsensmechanismus. Ein Angreifer mit Zugriff auf das entsperrte Host-Gerät, dessen Browserprofil oder Auth-Token könnte Spielwerte verändern. Wiederherstellungscodes sind Besitznachweise und sollten nicht öffentlich gezeigt werden. Für ein privates Weihnachtsessen ist dieses Modell pragmatisch; für Spiele mit Geldeinsatz oder unbekannten Teilnehmenden wäre eine vertrauenswürdige serverseitige Instanz erforderlich.

## Verfügbare npm-Befehle

```text
npm install             Abhängigkeiten installieren
npm run dev             Vite-Entwicklungsserver
npm run build           TypeScript prüfen und Produktionsbuild erstellen
npm run preview         Produktionsbuild lokal ausliefern
npm run lint            ESLint ausführen
npm run typecheck       TypeScript Strict Mode prüfen
npm test                Vitest einmalig ausführen
npm run test:watch      Vitest im Watch-Modus
npm run test:coverage   Coveragebericht erstellen
npm run test:rules      Realtime-Database-Regeln im Emulator testen
npm run test:e2e        Playwright Desktop- und Mobile-Smoke-Tests
npm run deploy          Build nach gh-pages veröffentlichen
```

## Datenschutz und Kosten

BankerBres erfasst keine E-Mail-Adressen und keine Passwörter. Gespeichert werden anonyme Firebase-IDs, Anzeigenamen, Spielaktionen, Depots, Stimmen und Resultate. Für den vorgesehenen kleinen privaten Einsatz ist die Anwendung auf den kostenlosen Firebase Spark Plan ausgelegt. Eine Garantie gegen absichtlichen Missbrauch, ungewöhnlich hohen Traffic oder spätere Änderungen der Firebase-Kontingente besteht nicht.
