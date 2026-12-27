/** Kurz erklärt, wofür ein Wert da ist (eigene Worte, keine Buchtexte). Regeldetails kommen aus den geladenen Beschreibungen. */
export const WOFUER: Record<string, string> = Object.fromEntries(`
MU|Tapferkeit und Willenskraft: Furcht überwinden, Magie wirken, im Kampf schnell sein.
KL|Wissen, Logik und Gedächtnis: wichtig für Wissenstalente und viele Zauber.
IN|Bauchgefühl und Wahrnehmung: Gefahren bemerken, Menschen einschätzen, Zauber wirken.
CH|Ausstrahlung und Überzeugungskraft: wichtig für Gespräche und Magie.
FF|Geschickte Hände: Handwerk, Schlösser, Fernkampf.
GE|Beweglichkeit und Reaktion: Schleichen, Klettern, Attacke und Parade.
KO|Zähigkeit: mehr Lebensenergie und Ausdauer, höhere Wundschwelle, Widerstand gegen Gift und Krankheit.
KK|Muskelkraft: Heben, Klettern, Attacke, Parade und Schadensbonus.
LeP|Mehr Lebensenergie: Du hältst mehr Treffer aus.
AuP|Mehr Ausdauer: Du hältst Anstrengung länger durch.
AsP|Mehr Astralenergie: Du kannst mehr oder stärker zaubern, bevor du ruhen musst.
MR|Höhere Magieresistenz: Fremde Zauber gegen dich gelingen schwerer.
Akrobatik|Salti, Überschläge, Balancieren und geschicktes Abrollen.
Athletik|Laufen, Springen, Heben und Werfen mit Kraft und Ausdauer.
Fliegen|Ein magisches Fluggerät wie Besen oder Teppich steuern.
Gaukeleien|Jonglieren, Taschenspielertricks und andere Kunststücke vorführen.
Klettern|Mauern, Bäume und Felsen hinauf- und wieder herunterkommen.
Körperbeherrschung|Gleichgewicht halten, Stürze abfangen, schnell reagieren.
Reiten|Reittiere sicher führen, auch in schwierigem Gelände oder im Kampf.
Schleichen|Dich lautlos bewegen, ohne gehört zu werden.
Schwimmen|Dich über Wasser halten, tauchen und Strecken schwimmen.
Selbstbeherrschung|Schmerz, Erschöpfung und Störungen aushalten, z. B. nach Wunden oder beim Zaubern.
Sich Verstecken|Dich so verbergen, dass andere dich nicht sehen.
Singen|Lieder vortragen, unterhalten und Stimmung erzeugen.
Sinnenschärfe|Dinge sehen, hören, riechen oder ertasten, die anderen entgehen.
Skifahren|Dich auf Skiern durch Schnee bewegen.
Stimmen imitieren|Tierlaute und menschliche Stimmen täuschend echt nachmachen.
Tanzen|Volks-, Hof- oder Kulttänze sicher vorführen.
Taschendiebstahl|Jemandem unbemerkt etwas abnehmen oder zustecken.
Zechen|Viel Alkohol vertragen und einen klaren Kopf behalten.
Betören|Jemanden mit Charme und Verführung für dich gewinnen.
Etikette|Dich in feiner Gesellschaft richtig benehmen und Fettnäpfchen vermeiden.
Galanterie|Mit Höflichkeit und Komplimenten beeindrucken.
Gassenwissen|In der Stadt Kontakte, Hehler, Gerüchte und Schleichwege finden.
Lehren|Anderen Wissen und Können beibringen.
Menschenkenntnis|Absichten, Lügen und Stimmungen anderer durchschauen.
Schauspielerei|Eine Rolle oder ein Gefühl überzeugend vorspielen.
Schriftl. Ausdruck|Briefe, Verträge und Geschichten gut formulieren.
Sich Verkleiden|Dein Aussehen verändern und als jemand anderes auftreten.
Überreden|Jemanden kurzfristig zu etwas bringen: lügen, feilschen, einschüchtern.
Überzeugen|Jemanden mit Argumenten dauerhaft umstimmen.
Fährtensuchen|Spuren finden, lesen und verfolgen.
Fallenstellen|Fallen für Tiere oder Verfolger bauen und tarnen.
Fesseln/Entfesseln|Jemanden sicher fesseln, Knoten binden oder dich selbst befreien.
Fischen/Angeln|In Bächen und Seen Nahrung fangen.
Orientierung|Den Weg und die Himmelsrichtung finden, auch in Höhlen und Gebäuden.
Seefischerei|Auf dem Meer mit Netz und Leine Fische fangen.
Wettervorhersage|Einschätzen, wie sich das Wetter entwickelt.
Wildnisleben|Draußen überleben: Lagerplatz, Feuer, Wasser und Schutz finden.
Anatomie|Wissen über den Körperbau, nützlich für Heilung und gezielte Treffer.
Baukunst|Gebäude, Brücken und Befestigungen planen und beurteilen.
Brett-/Kartenspiel|Strategie- und Kartenspiele gut spielen.
Geographie|Länder, Städte, Flüsse und Reisewege kennen.
Geschichtswissen|Vergangene Ereignisse, Herrscher und Kriege kennen.
Gesteinskunde|Gesteine, Erze und Edelsteine erkennen und finden.
Götter/Kulte|Götter, Tempel, Riten und Glaubensregeln kennen.
Heraldik|Wappen, Adelshäuser und Stammbäume zuordnen.
Hüttenkunde|Metalle gewinnen, beurteilen und legieren.
Kriegskunst|Truppen führen, Schlachten planen und die Lage einschätzen.
Kryptographie|Geheimschriften verschlüsseln und knacken.
Magiekunde|Zauber, Artefakte und magische Wesen erkennen und verstehen.
Mechanik|Hebel, Zahnräder, Fallen und Maschinen verstehen und bauen.
Pflanzenkunde|Kräuter, Gift- und Nutzpflanzen erkennen und finden.
Philosophie|Über Gedankenschulen Bescheid wissen und darüber diskutieren.
Rechnen|Zählen, Grundrechenarten und höhere Mathematik.
Rechtskunde|Gesetze, Strafen und Verfahren kennen.
Sagen/Legenden|Alte Geschichten kennen und Hinweise daraus ziehen.
Schätzen|Den Wert von Waren, Schmuck und Kunst einschätzen.
Schiffbau|Schiffe und Boote planen und bauen.
Sprachenkunde|Dialekte und alte Sprachen einordnen und ableiten.
Staatskunst|Politik, Verwaltung und Diplomatie verstehen.
Sternkunde|Sterne deuten und nach ihnen navigieren.
Tierkunde|Tiere, ihr Verhalten und ihre Schwächen kennen.
Abrichten|Tiere zähmen und ihnen Befehle beibringen.
Ackerbau|Felder bestellen und Nutzpflanzen beurteilen.
Alchimie|Tränke, Gifte und andere Mittel brauen und untersuchen.
Bergbau|Stollen anlegen, absichern und Erz abbauen.
Bogenbau|Bögen, Armbrüste und Pfeile herstellen und reparieren.
Boote Fahren|Ruder- und kleine Segelboote steuern.
Brauer|Bier und ähnliche Getränke brauen.
Drucker|Bücher und Blätter drucken.
Eissegler Fahren|Segelfahrzeuge über Eis steuern.
Fahrzeug Lenken|Kutschen, Karren und Streitwagen lenken.
Falschspiel|Bei Glücksspielen unbemerkt betrügen.
Feinmechanik|Schlösser, Uhren, Schmuck und kleine Mechanismen bauen.
Feuersteinbearbeitung|Werkzeug und Klingen aus Feuerstein schlagen.
Fleischer|Tiere schlachten, zerlegen und Fleisch haltbar machen.
Gerber/Kürschner|Häute und Felle zu Leder und Pelz verarbeiten.
Glaskunst|Glas blasen, schleifen und färben.
Grobschmied|Werkzeug, Hufeisen, Waffen und Rüstungen schmieden.
Handel|Preise kennen, gut ein- und verkaufen, Geld wechseln.
Hauswirtschaft|Haushalt, Vorräte, Personal und Feste organisieren.
Heilkunde Gift|Vergiftungen erkennen und behandeln.
Heilkunde Krankheiten|Krankheiten erkennen und behandeln.
Heilkunde Seele|Seelische Leiden und geistige Beeinflussung behandeln.
Heilkunde Wunden|Verletzte retten, Wunden versorgen und die Heilung fördern.
Holzbearbeitung|Dinge aus Holz schnitzen, bauen und reparieren.
Hundeschlitten Fahren|Ein Hundegespann über Schnee und Eis lenken.
Instrumentenbauer|Musikinstrumente bauen und reparieren.
Kapellmeister|Ein Orchester oder eine Musikgruppe leiten.
Kartographie|Karten und Pläne zeichnen und lesen.
Kochen|Schmackhafte und nahrhafte Mahlzeiten zubereiten.
Kristallzüchter|Kristalle züchten und bearbeiten.
Lederarbeiten|Schuhe, Taschen und Lederkleidung herstellen und flicken.
Malen/Zeichnen|Bilder, Porträts, Skizzen und Pläne anfertigen.
Maurer|Mauern und Wände aus Ziegel oder Stein errichten.
Metallguss|Metall in Formen gießen, z. B. Glocken oder Statuetten.
Musizieren|Ein Instrument spielen und damit unterhalten.
Schlösser Knacken|Schlösser ohne Schlüssel öffnen und Fallen daran entschärfen.
Schnaps Brennen|Hochprozentiges herstellen.
Schneidern|Kleidung nähen, ändern und beurteilen.
Seefahrt|Große Schiffe steuern und an Bord arbeiten.
Seiler|Seile und Taue herstellen, spleißen und beurteilen.
Steinmetz|Stein behauen und Mauerwerk beurteilen.
Steinschneider/Juwelier|Edelsteine schleifen, fassen und bewerten.
Stellmacher|Wagen, Kutschen und Räder bauen.
Steuermann|Ein Schiff auf Kurs halten und navigieren.
Stoffe Färben|Stoffe färben und bedrucken.
Tätowieren|Dauerhafte Hautbilder stechen.
Töpfern|Gefäße und Ziegel aus Ton formen und brennen.
Viehzucht|Nutztiere halten, züchten und ihren Zustand beurteilen.
Webkunst|Stoffe, Teppiche und Strickwaren herstellen.
Winzer|Wein anbauen, keltern und beurteilen.
Zimmermann|Häuser, Dachstühle und große Holzbauten errichten.
Anderthalbhänder|Kampf mit langen Schwertern, die ein- oder zweihändig geführt werden.
Armbrust|Schießen mit Armbrüsten.
Belagerungswaffen|Geschütze wie Ballisten und Katapulte bedienen.
Blasrohr|Schießen mit dem Blasrohr, oft mit vergifteten Pfeilen.
Bogen|Schießen mit Kurz-, Lang- und anderen Bögen.
Diskus|Wurfscheiben werfen.
Dolche|Kampf mit Dolchen und Messern auf kurze Distanz.
Fechtwaffen|Kampf mit leichten, schnellen Klingen wie Degen und Florett.
Hiebwaffen|Kampf mit einhändigen Äxten, Keulen, Streitkolben und Hämmern.
Infanteriewaffen|Kampf mit Hellebarden und anderen Stangenwaffen.
Kettenstäbe|Kampf mit Stäben, die durch Ketten verbunden sind.
Kettenwaffen|Kampf mit Morgenstern und anderen einhändigen Kettenwaffen.
Lanzenreiten|Angriff mit der Lanze vom Pferd aus.
Peitsche|Kampf und Kunststücke mit der Peitsche.
Raufen|Waffenloser Kampf mit Schlägen und Tritten.
Ringen|Waffenloser Kampf mit Griffen, Würfen und Festhalten.
Säbel|Kampf mit gebogenen einhändigen Klingen.
Schleuder|Steine und Bleikugeln mit der Schleuder schießen.
Schwerter|Kampf mit einhändigen Schwertern.
Speere|Kampf mit Speeren und Spießen im Nahkampf.
Stäbe|Kampf mit langen Stäben, z. B. dem Magierstab.
Wurfbeile|Beile und Äxte werfen.
Wurfmesser|Messer und Dolche werfen.
Wurfspeere|Speere werfen.
Zweihandflegel|Kampf mit großen, zweihändigen Flegeln.
Zweihand-Hiebwaffen|Kampf mit großen Äxten, Hämmern und Keulen.
Zweihandschwerter/-säbel|Kampf mit großen, zweihändigen Klingen.
`.trim().split('\n').map(z => z.split('|')))
