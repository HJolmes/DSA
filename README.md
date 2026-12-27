# DSA 4.1 Heldenbogen

Privates Web-Tool für einen DSA-4.1-Helden (Vite, React, TypeScript). Keine Server, keine Cloud: der Spielstand liegt im Browser (localStorage) und lässt sich als JSON exportieren/importieren.

## Hinweis

Inoffizielles Fan-Projekt für privates Spielen, nicht mit dem Rechteinhaber verbunden. „Das Schwarze Auge“ und zugehörige Namen gehören ihren Rechteinhabern.

- Das Repository enthält **keine Buchtexte, Zaubertexte, Scans oder Heldenbögen**. Eigene Bögen, Korrekturen und Regeldaten bleiben im Browser des Nutzers (localStorage/IndexedDB) und liegen nicht im Repo.
- Regeldaten (Zauber, Sonderfertigkeiten) lädt jeder Nutzer selbst aus einer von ihm gewählten Quelle oder aus Dateien aus dem eigenen Buch.
- Im Code stehen nur Rechenregeln und Zahlentabellen (Steigerungskosten, Talentliste mit Proben). Sie wurden mit dem eigenen Regelwerk abgeglichen; Fehler bitte als Issue melden.

## Start

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # Rechenlogik (Proben, Steigerungskosten, eBE)
```

Beim ersten Start gibt es drei Wege:

1. **Excel-Heldenblatt laden** (.xlsx von heldenblatt.ch, Version 3.9x): wird komplett im Browser gelesen.
2. **Neuen Helden anlegen**: leerer Bogen, per *Bearbeiten* befüllen.
3. **JSON laden**: Export eines früheren Stands.

Alle Daten bleiben im Browser (localStorage, automatisch). Zusätzlich zeigt die Leiste, ob es vom aktuellen Stand eine Sicherungskopie gibt (Export, Datei oder online). In Chrome/Edge am PC kann eine **Auto-Sicherung in Datei** verbunden werden (z. B. in einem OneDrive-Ordner): jede Änderung wird dann nach kurzer Pause dorthin geschrieben. Nach einem Neustart des Browsers muss die Datei einmal per Klick wieder verbunden werden. Heldendaten gehören nicht ins Repository (`private/` ist in `.gitignore`). Die Berechtigung für die Sicherungsdatei verfällt je nach Browser beim Beenden der App; dann steht „Datei-Sicherung pausiert“ und das nächste Tippen verbindet sie automatisch wieder (der Browser kann dabei nachfragen). Schlägt das Schreiben aus anderem Grund fehl, steht der Grund unter der Sicherungsleiste, und der nächste Versuch folgt bei der nächsten Änderung.

- **Auswahlfelder mit Eingabe:** Jedes Auswahlfeld ist durchsuchbar (Teiltreffer, ohne Groß-/Kleinschreibung und Umlaute; Pfeiltasten, Enter, Esc). In *Steigern* filtert ein Suchfeld alle Talente, Zauber und Kampftalente; geplante Ziele bleiben im Plan, auch wenn ihre Zeile ausgeblendet ist. Eingabefelder und Listen sind im dunklen Modus lesbar.

## Design

Am Seitenende umschaltbar: „Aventurien“ (Standard: Pergament, Leder, gotische Überschriften) oder „Schlicht“. Beide folgen dem hellen/dunklen Modus des Geräts. Eigene Gestaltung ohne Grafiken oder Logos aus den Büchern; Schriften Grenze Gotisch und Alegreya (SIL Open Font License), von der Seite selbst ausgeliefert.

## Tour

Beim ersten Öffnen eines Heldenbogens und bei jedem neu angelegten leeren Helden startet eine geführte Tour (bis zu 14 Schritte, bei einem neuen Helden einer mehr). Sie lässt sich mit „Überspringen“ oder Esc jederzeit beenden oder mit „Weiter“ (auch Pfeiltaste rechts) bis „Fertig“ durchklicken. „Bei neuen Helden nicht mehr automatisch zeigen“ schaltet den Automatikstart ab; der Knopf „Tour“ in der Kopfleiste startet sie jederzeit neu. Die Tour zeigt nur, was auf dem jeweiligen Gerät funktioniert: „Als App installieren“ erscheint nicht, wenn die App schon installiert ist oder der Browser keine Installation anbietet (PC außer Chrome/Edge/Opera); die Auto-Sicherung in eine Datei (Knopf, Statusanzeige, Tour-Text) gibt es nur dort, wo der Browser sie kann (Chrome/Edge am PC). Dazu kommen kurze Hinweise „Für dein Gerät“ (Android, iPhone/iPad, PC).

## Mehrere Helden

Im Kopf zeigt „Helden (n)“ die Verwaltung: öffnen, duplizieren (unabhängige Kopie, z. B. zum Ausprobieren von Steigerungen), exportieren, löschen und neue Helden hinzufügen (Excel-Heldenblatt, JSON-Export, leerer Held). Ab zwei Helden erscheint im Kopf eine Auswahl zum Wechseln. Jeder Held ist unabhängig gespeichert; Regeldaten und Korrekturen gelten für alle. Jeder Browser-Tab merkt sich seinen eigenen Helden, so lassen sich mehrere Helden gleichzeitig in mehreren Tabs benutzen. Öffnen zwei Tabs denselben Helden, gilt der zuletzt gespeicherte Stand; der andere Tab übernimmt ihn automatisch. Die Auto-Sicherung in eine Datei wird pro Held verbunden. Der frühere einzelne Held wird beim ersten Start automatisch übernommen.

## Als App installieren (PWA)

Die Seite ist eine Progressive Web App: Im Browser „App installieren“ bzw. „Zum Startbildschirm hinzufügen“ wählen (Chrome/Edge: Symbol in der Adressleiste, Android: Menü, iPhone/iPad Safari: Teilen → Zum Home-Bildschirm). Danach startet sie wie eine normale App und läuft **offline**; Held, Regeldaten und Korrekturen liegen auf dem Gerät. Neue Versionen werden beim nächsten Online-Start geladen, ein Hinweis bietet das Neuladen an. Regeldaten-Updates von GitHub brauchen Internet.

## Veröffentlichen (GitHub Pages)

`.github/workflows/pages.yml` baut und veröffentlicht bei Push auf `main`. Einmalig: Repo → Settings → Pages → Source: **GitHub Actions**.

## Excel-Import testen

```bash
HELDENBLATT=/pfad/zum/Heldenblatt.xlsx npm test
```

## Funktionen

- **Bogen**: Person, Eigenschaften, LeP/AuP/AsP/Wunden-Tracker, abgeleitete Werte, Vor-/Nachteile, SF, Sprachen, Besitz. Geld, Gegenstände, Rüstung und die übrigen Abschnitte (Kleidung, Tränke …) lassen sich über „Ändern“ direkt in der Karte bearbeiten, ohne Bearbeiten-Modus
- **Talente / Zauber / Kampf**: Steigern mit AP-Kosten laut Steigerungstabelle (Spalten A+ bis H), Maximalwert = höchste Eigenschaft der Probe + 3 (Begabung +5); nach jeder Buchung erscheint kurz ein Hinweis mit „Rückgängig“
- **Kampf**: eff. BE (Rüstung − Rüstungsgewöhnung), INI, AT/PA je Waffe, AT/PA-Verteilung je Kampftalent
- **Bearbeiten-Modus**: Eigenschaften, Modifikatoren, TaW/ZfW, Talente/Zauber/Waffen/SF hinzufügen und entfernen (ohne AP-Kosten). Bei einem selbst angelegten Helden zieht der Startwert („Gen.“) beim Eintragen der Eigenschaft mit; „Gen.“ und „Mod“ lassen sich auch einzeln ändern
- **Boni und feste Werte**: Der berechnete Wert ist immer der Standard. Im Bearbeiten-Modus setzt „±“ einen Bonus/Malus oder festen Wert samt Grund (Eigenschaften, abgeleitete Werte, Talente, Zauber, RS, BE, INI, AT, PA, FK, TP). ✱ markiert angepasste Werte, die Karte „Boni & feste Werte“ auf dem Bogen listet sie zum Entfernen. Boni auf Eigenschaften wirken auf Proben und TP/KK, nicht auf LeP, AT-Basis usw.
- **Excel-Import**: übernimmt alle ausgefüllten Bereiche des Heldenblatts, u. a. Fernkampfwaffen, Schilde, Liturgien, Objektrituale, Besitz, Bekannte und Hintergrund; leere Bereiche erscheinen nicht. Vorgabe ist der Bogen: Wo eine Formel von Hand überschrieben ist, wird der Formelwert Standard und die Eingabe ein Bonus darüber (`src/lib/formelwerte.ts`)
- **Suche** (Kopfleiste): durchsucht den ganzen Helden und die Regeldaten, zeigt Wert und Fundort und springt per Antippen dorthin (`src/lib/suche.ts`)
- **Was bringt das?**: Antippen eines Namens (Handy: ⓘ) erklärt Talent, Zauber, SF, Vor-/Nachteil oder Eigenschaft und rechnet aus, was der nächste Punkt bringt (Erfolgschance exakt über alle 8000 Würfe, `src/lib/gewinn.ts`). Beschreibungen lädt der Browser beim ersten Antippen aus der DSA-Vault (`src/lib/beschreibung.ts`); sie sind nicht Teil des Repos, Buch-Korrekturen haben Vorrang. 36 SF, die dort fehlen, ergänzt `src/lib/sfergaenzung.ts` mit eigenen Kurzfassungen samt Quelle
- **Steigern**: Die Suche findet die Suche auch Sonderfertigkeiten sowie noch nicht gelernte Talente, Kampftalente und Zauber. Liste und Preise der Sonderfertigkeiten liest der Excel-Import aus dem eigenen Bogen; sie werden nur beim Helden gespeichert.
- **Nachtruhe** (Karte „Zustand“): regeneriert LeP, AsP, AuP und KaP nach den Formeln des Excel-Bogens (`src/lib/rast.ts`), würfelt selbst oder nimmt eigene Würfe
- **Excel-Bogen aktualisieren**: Helden → „Aus Excel aktualisieren“ übernimmt einen neuen Bogen in einen vorhandenen Helden; im Tool Gekauftes, eigene Boni und Zustand bleiben auf Wunsch (`src/lib/aktualisieren.ts`)
- **Handy**: jede Zeile zeigt nur Name, Hauptwert und Würfel; Antippen klappt die übrigen Werte auf. Karten lassen sich einklappen (wird gemerkt), „Menü“ enthält Helden, Bearbeiten, Export und Tour
- **Würfler**: 3W20-Proben (TaP*, Doppel-/Dreifach-1/20, negative eff. TaW senkt Eigenschaften), Talent- und Zauberproben per 🎲

## Datenformat

`{ version, held, apFrei, apAusgegeben, status, log }` – siehe `src/lib/types.ts`.

## Eigene Korrekturen (Buchwerte)

Zauberwerte aus dem eigenen Buch (Datei `dsa41-korrekturen.json`, Typ `korrekturen`) überschreiben die Vault-Werte feldweise und bleiben bei Vault-Updates erhalten. Laden unter *Regeln → Korrekturen laden*. Die Datei bleibt im Browser, nicht im Repo.

## Steigern (Tab „Steigern“)

- **Werte:** Eigenschaften (Spalte H), Zukäufe LeP (H), AuP (E), AsP (G), MR (H) mit Höchstwerten wie im Excel-Blatt, Talente, Sprachen und Schriften, Kampftalente, Zauber, Ritual- und Liturgiekenntnis.
- **Spalte pro Schritt:** Basis, Unfähigkeit +1, Begabung −1, Spezielle Erfahrung −1 (nur nächster Schritt, danach verbraucht), Lernmethode (Lehrmeister −1, Selbststudium +1, ab TaW 10 +2). Begabung/Unfähigkeit gelten über Listen am Helden (Talent, Talentgruppe, Merkmal, Zauber) automatisch für alle betroffenen Werte.
- **Aktivierung** (Spezialtalente, Zauber lernen): Zeile „Akt.“ = Faktor × 5.
- **Komfort:** Zielwert eintragen und mehrere Stufen auf einmal buchen, Steigerungsplan mit Gesamtkosten und Restguthaben, Protokoll mit Datum, einzelnes Zurücknehmen (nur der jeweils letzte Eintrag eines Wertes), Export als CSV/JSON.
- **SF kaufen:** Voraussetzungen werden geprüft (Eigenschaft, Talent/Zauber, andere SF), Preis „1./weitere“ wird vorgeschlagen, Verbilligungen wählbar. Nachteile (100 × GP) und schlechte Eigenschaften (50 × GP je Punkt) lassen sich abbauen.
- **Zeitaufwand** (1 ZE pro AP, Zauber ½, SF AP/5, höchstens 4 ZE/Tag) wird nur angezeigt.
- Mit ⚠ markierte Regeln stammen aus den Regeldaten (Vault), nicht aus dem eigenen Buch: bitte abgleichen. Aus dem Excel-Blatt bestätigt sind Steigerungstabelle, Zukauf-Spalten und -Höchstwerte sowie die Aktivierung (Faktor × 5).

### Weitere Funktionen im Tab „Steigern“

- **SF nachtragen:** SF eintragen und protokollieren, ohne AP abzuziehen (bereits bezahlt).
- **AP-Konto korrigieren:** freies Guthaben und eingesetzte AP manuell setzen, mit Protokolleintrag (rückgängig nur als jüngster Eintrag).
- **Steigerungsvorschlag:** Budget und Gewichtung auf die Ziele Schaden, AsP, Vielseitigkeit; gierige Auswahl nach Zuwachs pro AP, mit Kosten, Summe, Restguthaben und Kosten pro Effekt. Schaden = Zuwachs des erwarteten Schadens pro Wirken (Fehlschläge zählen 0, begrenzt durch den AsP-Vorrat); „Vielseitigkeit“ nennt die günstigsten neuen Zauber/Spezialtalente (Repräsentation und Mentor werden nicht geprüft). Steigerbare Posten lassen sich als Plan übernehmen.
- **Schadenszauber-Vergleich:** AsP-Kosten, erwarteter Schaden (RS 0/3/6), AsP pro Schaden und Rüstungseinfluss. Es zählen nur Buchwerte aus den Korrekturen; reine Vault-Werte sind als „⚠ Vault, bitte mit dem Buch abgleichen“ markiert. Zauber mit `vergleich: false` in der Schadensregel (z. B. Respondami) erscheinen nicht.
- **SF-Wirkung auf dem Bogen:** wird nur gezeigt, wenn Buchwerte vorliegen (Korrekturen-Datei, Feld `sf`: `{ name, wirkung, quelle }`). Für Konzentrationsstärke und Astrale Meditation fragt das Tool sonst nach der Buchseite.

## Begleiter (Vertrautentier, Reittiere)

Tab „Begleiter“, Regeln und Tabellen wie im Excel-Heldenblatt (Blatt „Eigenschaften“, Block Vertrautentier, und „Ausrüstung“, Begleiter-Tabelle). Bitte mit dem Buch abgleichen.

- **Vertrautentier:** 14 Arten mit Startwerten, Rasse, Machtvoller Vertrauter, Anheben bei der Verbindung (Kosten, Höchstwerte, Fehlermeldungen), Zukauf mit Vertrauten-AP (¼ der Helden-AP, Spalte F der Steigerungstabelle), Vertrautenmagie (12 Rituale, Zwiegespräch/Krötenschlag kostenlos), GP-Wert.
- **Tierische Begleiter:** Tabelle mit Reit- und Haustieren, Werte kommen aus der Auswahl.
- **Excel-Import** liest Art, Werte und Rituale mit; der Bogen braucht dafür keinen Bearbeiten-Modus.
- Abweichungen: Im Excel-Blatt nutzt die Anheben-Formel bei IN den Höchstwert von MU; hier gilt der Höchstwert von IN. Die Steigerungstabelle endet hier bei Wert 31.
- Die Tabellen stammen aus dem Excel-Blatt, nicht aus dem Buch (gleiche Grauzone wie die Steigerungstabelle).

## Online-Sicherung

Jeder Held kann sich automatisch online sichern (Knopf „☁ Online-Sicherung“ unter der Kopfleiste). Kein Konto, keine Kosten; es läuft über denselben Cloudflare-Worker wie die Gruppe.

- **Code:** Beim Einrichten entsteht ein zufälliger Sicherungscode (eigener Code pro Held, nicht der Gruppencode). Mit ihm lässt sich der Held auf jedem Gerät laden („Held aus Online-Sicherung laden“ auf dem Startbildschirm oder in der Karte). **Wer den Code hat, kann den Helden lesen und überschreiben.** Ohne Code gibt es keine Wiederherstellung.
- **Automatisch:** 30 Sekunden nach der letzten Änderung, höchstens alle 3 Minuten (das kostenlose Kontingent erlaubt ca. 1000 Schreibvorgänge pro Tag für alle zusammen), und beim Verlassen der Seite. „Jetzt sichern“ geht sofort. Der Browser-Speicher bleibt unverändert.
- **Konfliktschutz:** Wurde der Held auf einem anderen Gerät geändert, wird nichts überschrieben. Die App fragt: Online-Stand laden oder den eigenen erzwingen.
- **Verlauf:** Die letzten 5 Fassungen (höchstens eine je 30 Minuten) lassen sich als neuer Held laden.
- **Löschen:** Jeder kann seine Online-Sicherung selbst löschen (Knopf in der Karte); dafür genügt der Code, kein Admin-Code.
- Dupliziert man einen Helden, bekommt die Kopie keine Online-Sicherung (sonst würden sich beide überschreiben).

## Foto/Scan (OCR)

Im Formular „Zauber eintragen“ / „SF eintragen“ liest „📷 Foto/Scan lesen“ ein Foto einer Buchseite und füllt die Felder vor (Probe, Zauberdauer, Kosten, Reichweite, Zielobjekt, Wirkungsdauer, Merkmale, Komplexität, Verbreitung, Wirkung). Die Erkennung läuft **im Browser** (Tesseract.js, deutsches Modell), ohne Server, ohne Kosten und ohne GitHub Actions; das Foto verlässt das Gerät nicht.

- Die OCR-Dateien (ca. 9 MB) kopiert `npm run ocr:assets` beim Build aus `node_modules` nach `public/ocr` (nicht im Repo) und liefert die Seite selbst aus. Beim ersten Scan werden sie geladen, danach liegen sie im Cache (offline nutzbar).
- Erkannt werden Zeilen der Form „Probe: …“, „Kosten: …“ usw. Alles andere bleibt leer. Der erkannte Rohtext lässt sich prüfen, korrigieren und neu auswerten.
- Die Erkennung ist nur ein Vorschlag: bitte **jedes Feld mit dem Buch abgleichen**. Bei schlechten Fotos entstehen Lesefehler (z. B. in Zahlen).
- Speichern: „Nur für mich speichern“ legt den Eintrag in die eigenen Korrekturen (auch ohne Gruppe), „Für alle speichern“ teilt ihn mit der Gruppe.

## Gruppe (Daten teilen)

Optional: Zauber und SF aus dem eigenen Buch lassen sich in Gruppen mit Freunden teilen. Dafür gibt es einen kleinen Cloudflare-Worker (`worker/teilen.js`, KV-Speicher, kostenloser Plan reicht). Die Daten liegen **nicht** in diesem Repo.

- **Mehrere Gruppen, ein Held = eine Gruppe:** Unter *Regeln → Gruppe* erzeugt „Neue Gruppe erstellen“ einen zufälligen Code (24 Zeichen). Wer den Code eingibt („Beitreten“), ordnet seinen Helden dieser Gruppe zu. Die Zuordnung gehört zum Helden (steht in seiner Datei/Sicherung); „Gruppe verlassen“ löst sie, die Einträge bleiben in der Gruppe.
- **Zugang:** Der Code ist Zugang und Schlüssel (der Worker speichert nur den Hash). Wer ihn kennt, kann lesen und schreiben. Eigener Name und Adresse des Speichers gelten für den ganzen Browser.
- Ein Eintrag pro Zauber/SF und Gruppe. Jeder darf ihn ändern, die App warnt, dass die Änderung für alle gilt. Die letzten 5 Fassungen bleiben im Verlauf und lassen sich ins Formular zurückladen. Wurde ein Eintrag inzwischen von jemand anderem geändert, fragt die App vor dem Überschreiben.
- Vorrang: Vault < Gruppe < eigene Korrekturen-Datei. „Eigene Korrekturen hochladen“ legt nur neue Einträge an.
- Löschen von Einträgen/Gruppen nur mit dem Admin-Code des Speicher-Betreibers (Worker-Secret `ADMIN_CODE`).
- Einrichtung des Speichers: KV-Namespace anlegen, `worker/teilen.js` mit Binding `DATEN` und Secret `ADMIN_CODE` deployen (optional `GRUPPE_CODE` für eine ältere feste Gruppe), Adresse in der App eintragen. Erlaubte Herkunft (CORS) und Grenzen (max. 200 Gruppen, 2000 Einträge je Gruppe) stehen oben in der Worker-Datei.
- Hinweis: Wer Buchinhalte teilt, trägt dafür selbst die Verantwortung (Urheberrecht).

## Bekannte Lücken

- Liturgien, Ausrüstungsverwaltung, fremde Repräsentationen, Zweitstudium und Lehr-/Geldkosten fehlen.
- Probe-Zusätze (+MR, Eigenschaft „Eign“) über das Zusatzfeld.
