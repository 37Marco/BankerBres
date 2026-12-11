import type { EventConsequence, EventOption, GameEvent } from '../domain/types';

type Flags = Readonly<Record<string, boolean | number | string>>;

function consequence(
  id: string,
  probability: number,
  headline: string,
  description: string,
  priceChangePercent: number,
  setFlags?: Flags,
  followUpEventIds?: readonly string[],
): EventConsequence {
  return { id, probability, headline, description, priceChangePercent, setFlags, followUpEventIds };
}

function option(id: string, label: string, description: string, consequences: readonly EventConsequence[]): EventOption {
  return { id, label, description, consequences };
}

/**
 * Sämtliche Texte dürfen die Platzhalter {beerName}, {breweryName}, {playerName},
 * {otherPlayerName}, {origin} und {alcoholContent} enthalten. Auswirkungen bleiben
 * bis zur Auswertung geheim; dieses Konfigurationsmodul wird nur vom Host geladen.
 */
export const gameEvents: readonly GameEvent[] = [
  {
    id: 'deutschland-expansion',
    title: 'Der grosse Schritt über den Rhein',
    description: '{breweryName} erhält ein verlockendes Angebot für eine Abfüllanlage in Freiburg im Breisgau. Der Makler verspricht «Schweizer Qualität zu deutschen Quadratmeterpreisen».',
    options: [
      option('bauen', 'Werk bauen', 'Wir expandieren mit Sudkessel, Büro und verdächtig günstigem Parkplatz.', [
        consequence('genehmigt', 0.64, 'Prosit, Deutschland!', 'Die Bewilligung kommt überraschend vor dem Faxgerät an. Der deutsche Handel bestellt palettenweise {beerName}.', 24, { germanyPlant: true }, ['deutsches-werk']),
        consequence('formular', 0.36, 'Formular A38', 'Eine fehlende Hopfenverkehrsbescheinigung blockiert den Bau. Immerhin besitzt die Firma nun 600 Warnwesten.', -16, { germanyPlant: true, germanyPermitTrouble: true }, ['deutsches-werk']),
      ]),
      option('exportieren', 'Nur exportieren', 'Wir testen den Markt ohne eigenes Werk und schicken Lastwagen über die Grenze.', [
        consequence('durst', 0.72, 'Grenzenloser Durst', 'Südbaden entdeckt {beerName}; sogar die Zollstelle bestellt eine Kiste.', 12, { germanyExport: true }),
        consequence('maut', 0.28, 'Maut statt Marge', 'Logistik und Pfandetiketten fressen den Gewinn schneller als eine Weihnachtsrunde Nüssli.', -7, { germanyExport: true }),
      ]),
      option('daheim', 'In {origin} bleiben', 'Wir investieren lieber in den bestehenden Standort.', [
        consequence('heimvorteil', 0.7, 'Heimvorteil', 'Die lokale Kundschaft feiert die Bodenständigkeit und kauft demonstrativ zwei Runden.', 7, { localFocus: true }),
        consequence('kleingeist', 0.3, 'Zu wenig Fernweh', 'Die Presse nennt den Entscheid «strategisch sehr gemütlich».', -5, { localFocus: true }),
      ]),
    ],
  },
  {
    id: 'deutsches-werk',
    title: 'Alarm im deutschen Werk',
    description: 'Im neuen Werk wurde Schweizerdeutsch als Betriebssprache eingeführt. Niemand weiss, ob «das längt» eine Mengenangabe oder eine Qualitätsnorm ist.',
    prerequisites: [{ flag: 'germanyPlant', equals: true }],
    options: [
      option('kurs', 'Crashkurs Schweizerdeutsch', 'Die Belegschaft lernt «Chuchichäschtli», bevor sie an den Sudkessel darf.', [
        consequence('verstanden', 0.65, 'Grüezi mitenand', 'Nach zwei Tagen läuft das Werk rund; «Es bitzeli» wird offiziell als 2,5 Liter definiert.', 18, { germanyPlantStable: true }),
        consequence('verwirrt', 0.35, 'Chuchichäschtli-Stillstand', 'Die Ausspracheprüfung legt drei Schichten lahm.', -12, { germanyPlantStable: false }),
      ]),
      option('hochdeutsch', 'Handbuch auf Hochdeutsch', 'Ein 480-seitiges Betriebshandbuch soll Klarheit schaffen.', [
        consequence('norm', 0.75, 'Deutsche Gründlichkeit', 'Jeder Handgriff ist nummeriert, laminiert und erstaunlich effizient.', 11, { germanyPlantStable: true }),
        consequence('band', 0.25, 'Band 7 fehlt', 'Ohne Anhang 7b darf niemand den Flaschenöffner bedienen.', -8, { germanyPlantStable: false }),
      ]),
    ],
  },
  {
    id: 'fcb-sponsoring',
    title: 'Rotblau oder rote Zahlen?',
    description: 'Der FC Basel bietet {beerName} die Trikotärmel, zwölf Stadionbanden und einen Platz neben dem Pausenwurst-Senf an.',
    options: [
      option('hauptsponsor', 'Gross einsteigen', 'Wir buchen das volle Paket inklusive Torjubel-Jingle.', [
        consequence('meisterlauf', 0.55, 'Joggeli-Jubel', 'Eine Siegesserie macht das Logo schweizweit bekannt.', 28, { sportsSponsor: 'large' }, ['stadion-skandal']),
        consequence('eigengoal', 0.45, 'Marketing-Eigentor', 'Der Jingle läuft vor allem nach Gegentoren. Die Kommentarspalten glühen.', -19, { sportsSponsor: 'large' }, ['stadion-skandal']),
      ]),
      option('klein', 'Nur Pausenwurst-Partner', 'Bescheidenes Logo, kalkulierbares Risiko.', [
        consequence('kult', 0.7, 'Senf, Wurst und Bier', 'Die Kombination wird zum Stadionkult.', 11, { sportsSponsor: 'small' }),
        consequence('fleck', 0.3, 'Logo im Senffleck', 'Das Logo ist auf keinem Foto vollständig erkennbar.', -3, { sportsSponsor: 'small' }),
      ]),
      option('absagen', 'Freundlich absagen', 'Sport bleibt Sport, Bier bleibt Bilanz.', [
        consequence('solide', 0.8, 'Kasse geschont', 'Analysten loben die Kostendisziplin.', 4),
        consequence('konkurrenz', 0.2, 'Konkurrenz im Stadion', 'Das Konkurrenzbier wird neuer Publikumsliebling.', -9),
      ]),
    ],
  },
  {
    id: 'stadion-skandal',
    title: 'Das alkoholfreie Abseits',
    description: 'Beim Spitzenspiel wurden versehentlich alkoholfreie und normale Fässer vertauscht. Die Familienkurve singt plötzlich bis Mitternacht.',
    prerequisites: [{ flag: 'sportsSponsor', equals: 'large' }],
    options: [
      option('offenlegen', 'Fehler offenlegen', 'Rückruf, Entschuldigung und Gratiswasser für alle Betroffenen.', [
        consequence('respekt', 0.68, 'Fairplay-Punkt', 'Die transparente Reaktion überzeugt Fans und Behörden.', 9),
        consequence('busse', 0.32, 'Teures Fairplay', 'Die Busse ist ebenso deutlich wie die Medienmitteilung.', -14),
      ]),
      option('var', 'Den VAR beschuldigen', 'Die Video-Assistenten hätten die Fässer verwechseln müssen.', [
        consequence('meme', 0.42, 'Viraler Volltreffer', 'Die absurde Ausrede wird zum Meme und steigert den Absatz.', 17),
        consequence('rotekarte', 0.58, 'Rote Karte', 'Verband und Fans zeigen der Brauerei gleichzeitig Rot.', -24),
      ]),
    ],
  },
  {
    id: 'preisrunde',
    title: '{playerName} hat beim Saufen das Geheimrezept verraten',
    description: '{otherPlayerName} findet morgens ein Video: {playerName} erklärt der Konkurrenz mit zwei Bierdeckeln und sehr viel Selbstvertrauen das komplette Zbier-Rezept.',
    playerPlaceholders: true,
    options: [
      option('stark', 'Alles abstreiten', 'Wir behaupten, es sei das Rezept für Kartoffelsuppe gewesen.', [
        consequence('premium', 0.58, 'Die Kartoffel-Ausrede zieht', '{playerName} wird zum Meme, aber niemand glaubt mehr an einen echten Rezept-Leak. Die Bekanntheit explodiert.', 18, { premiumPricing: true }),
        consequence('boykott', 0.42, 'Leider war die Kamera in 4K', 'Das Video zeigt sogar die geheime Zutat. Die Konkurrenz bringt noch am selben Nachmittag Zbüür heraus.', -20, { premiumPricing: true }),
      ]),
      option('sanft', 'Rezept sofort ändern', '{otherPlayerName} darf eine neue geheime Zutat bestimmen.', [
        consequence('akzeptiert', 0.72, 'Genialer neuer Geschmack', '{otherPlayerName} wählt eine Prise Muttenzer Magie. Testtrinker verlangen sofort Nachschub.', 22),
        consequence('vergleich', 0.28, 'Die geheime Zutat war Aromat', 'Der erste Sud schmeckt wie eine sehr flüssige Bahnhofswurst.', -17),
      ]),
      option('halten', 'Preis halten', 'Wir schlucken die Mehrkosten und hoffen auf günstigeren Hopfen.', [
        consequence('loyal', 0.62, 'Treue zahlt zurück', 'Die faire Preisbotschaft bringt neue Stammkundschaft.', 6),
        consequence('marge', 0.38, 'Marge verdampft', 'Die Kosten bleiben hoch, die Bilanz wird dünn.', -10),
      ]),
    ],
  },
  {
    id: 'marketingchef',
    title: 'Gesucht: ein Marketinggenie',
    description: 'Der Verwaltungsrat sucht eine Person, die {beerName} ins Gespräch bringt. {playerName} hat während der Sitzung besonders selbstbewusst genickt.',
    playerPlaceholders: true,
    options: [
      option('spieler', '{playerName} ernennen', 'Budget, Passwort und Megafon gehen an {playerName}.', [
        consequence('viral', 0.6, '{playerName} geht viral', 'Die Kampagne «Bier hält Beteiligungen flüssig» erobert die Feeds.', 35, { marketingChief: '{playerName}', marketingSuccess: true }, ['marketing-nachspiel']),
        consequence('vergessen', 0.4, 'Ein winziges Detail fehlt', '{playerName} dreht einen brillanten Spot – und vergisst, {beerName} zu erwähnen.', -25, { marketingChief: '{playerName}', marketingSuccess: false }, ['marketing-nachspiel']),
      ]),
      option('agentur', 'Zürcher Agentur beauftragen', 'Sie präsentiert 84 Slides und ein Wort, das mit «Purpose» beginnt.', [
        consequence('preis', 0.66, 'Goldener Werbehahn', 'Die Kampagne gewinnt Preise und ausnahmsweise auch Kundschaft.', 16, { agencyMarketing: true }),
        consequence('rechnung', 0.34, 'Mehr Slides als Verkäufe', 'Die Rechnung hat mehr Stellen als der neue Absatz.', -13, { agencyMarketing: true }),
      ]),
      option('etikette', 'Nur Etikette auffrischen', 'Eine kleine Typografieänderung soll reichen.', [
        consequence('edel', 0.76, 'Kupfer wirkt', 'Das neue Etikett fällt positiv auf.', 7),
        consequence('lesefehler', 0.24, 'Aus Amber wird Amboss', 'Ein Druckfehler sorgt für irritierte Bestellungen aus Metallbaubetrieben.', -4),
      ]),
    ],
  },
  {
    id: 'marketing-nachspiel',
    title: 'Das Vermächtnis von {playerName}',
    description: 'Die Marketingabteilung trägt noch immer die Handschrift von {playerName}. Nun soll {otherPlayerName} die Kampagne international verlängern.',
    prerequisites: [{ flag: 'marketingChief' }],
    playerPlaceholders: true,
    options: [
      option('duo', 'Das Duo machen lassen', '{playerName} und {otherPlayerName} erhalten freie Hand.', [
        consequence('dreamteam', 0.57, 'Werbe-Dreamteam', 'Ein trockener Börsenspot macht {beerName} zum Gesprächsthema.', 23),
        consequence('livestream', 0.43, 'Livestream bleibt live', 'Nach der Präsentation läuft die Kamera weitere 47 peinliche Minuten.', -18),
      ]),
      option('aufsicht', 'Compliance daneben setzen', 'Jeder Witz braucht neu drei Unterschriften.', [
        consequence('sicher', 0.8, 'Sauber und solide', 'Kein Skandal, ein kleines Absatzplus.', 7),
        consequence('langweilig', 0.2, 'Humor bewilligungspflichtig', 'Die Kampagne ist rechtssicher und vollständig unsichtbar.', -5),
      ]),
    ],
  },
  {
    id: 'influencer',
    title: '{playerName} will Bier-Influencer werden',
    description: '{playerName} verspricht 2,4 Millionen Aufrufe. Der bisherige Kanalrekord liegt bei 84 – davon stammen 63 von {otherPlayerName}.',
    playerPlaceholders: true,
    options: [
      option('vertrag', '{playerName} live gehen lassen', 'Ohne Drehbuch, aber mit unbegrenztem Zugang zum Kühlschrank.', [
        consequence('trend', 0.59, '#ZbierZieht', '{playerName} öffnet die Flasche mit einem Kassenzettel. Der Clip trendet und die Lager leeren sich.', 27, { influencerCampaign: true }),
        consequence('falschemarke', 0.41, 'Falsche Flasche', '{playerName} hält während des gesamten Clips das Konkurrenzbier in die Kamera.', -22, { influencerCampaign: true }),
      ]),
      option('mikro', '{otherPlayerName} filmt zur Sicherheit', 'Ein Handy, ein Versuch und ausdrücklich kein Tanz.', [
        consequence('glaubwürdig', 0.78, 'Kleine Reichweite, grosse Wirkung', '{otherPlayerName} trifft genau den richtigen trockenen Humor. Muttenz teilt das Video geschlossen.', 12),
        consequence('zwölfrechnungen', 0.22, 'Frontkamera war aus', 'Vierzehn Minuten perfekte Moderation – leider gefilmt wurde nur eine Hosentasche.', -6),
      ]),
    ],
  },
  {
    id: 'detailhandel',
    title: 'Das orange Regal',
    description: 'Ein grosser Schweizer Detailhändler bietet nationale Listung an – verlangt aber eine «regaloptimierte» Flasche.',
    options: [
      option('anpassen', 'Flasche quadratisch machen', 'Vier Ecken, kein Wegrollen, neue Probleme beim Anstossen.', [
        consequence('platzwunder', 0.61, 'Regalwunder', 'Pro Palette passen 18 Prozent mehr Flaschen. Der Einkauf jubelt.', 22, { retailNational: true }),
        consequence('ecken', 0.39, 'Zu viele Ecken', 'Die neue Abfüllanlage kommt mit Geometrie nicht zurecht.', -17, { retailNational: true }),
      ]),
      option('klassisch', 'Auf runder Flasche bestehen', 'Tradition vor Regalplanogramm.', [
        consequence('respekt', 0.48, 'Prinzipien verkaufen', 'Die klare Haltung schafft Nachfrage und doch noch Regalplatz.', 13),
        consequence('auslistung', 0.52, 'Kein Platz', 'Das Angebot geht an eine geschmeidigere Konkurrenz.', -9),
      ]),
      option('regional', 'Nur regionale Filialen', 'Ein überschaubarer Pilot ohne Flaschenakrobatik.', [
        consequence('pilot', 0.82, 'Pilot hebt ab', 'Die Testfilialen melden starke Verkäufe.', 10, { retailPilot: true }),
        consequence('palette', 0.18, 'Palette verschwunden', 'Die gesamte Pilotlieferung landet irrtümlich im Gartenmöbel-Lager.', -4, { retailPilot: true }),
      ]),
    ],
  },
  {
    id: 'winterbier',
    title: 'Zimt im Sudkessel',
    description: 'Die Produktentwicklung schlägt ein Winterbier mit Tannenspitzen, Zimt und exakt {alcoholContent}% Alkohol vor.',
    options: [
      option('mutig', 'Rezept unverändert brauen', 'Weihnachten in flüssiger Form – möglicherweise inklusive Baum.', [
        consequence('ausverkauft', 0.54, 'Festliche Sensation', 'Das Winterbier ist vor dem ersten Advent ausverkauft.', 26, { winterBeer: true }),
        consequence('raeucherstab', 0.46, 'Trinkbarer Räucherstab', 'Testpersonen fragen nach dem Feuerlöscher.', -18, { winterBeer: true }),
      ]),
      option('dezent', 'Nur eine Spur Zimt', 'Das Stammrezept bleibt erkennbar.', [
        consequence('harmonie', 0.77, 'Winterliche Balance', 'Ein solides Saisonprodukt schafft Zusatzumsatz.', 12, { winterBeer: true }),
        consequence('unsichtbar', 0.23, 'Teurer Etikettenwechsel', 'Niemand schmeckt einen Unterschied, alle sehen nur den höheren Preis.', -6, { winterBeer: true }),
      ]),
      option('lassen', 'Bei {beerName} bleiben', 'Der Klassiker braucht keine Gewürzschublade.', [
        consequence('klassiker', 0.7, 'Klassiker bestätigt', 'Die Stammkundschaft prostet erleichtert.', 5),
        consequence('trend', 0.3, 'Saisontrend verpasst', 'Konkurrenten verkaufen Glühbier in Strömen.', -7),
      ]),
    ],
  },
  {
    id: 'hopfenkrise',
    title: 'Der Hopfen ist knapp',
    description: 'Eine schlechte Ernte trifft die Branche. Im Lager reicht der Aromahopfen nur noch für sechs Wochen.',
    options: [
      option('vorrat', 'Restbestand aufkaufen', 'Wir überbieten alle und füllen das Lager bis unters Dach.', [
        consequence('gold', 0.58, 'Grünes Gold', 'Die Produktion läuft weiter und die Konkurrenz steht trocken.', 24, { hopStock: true }),
        consequence('schimmel', 0.42, 'Zu feucht gelagert', 'Ein Drittel des teuren Vorrats entwickelt ein eigenes Ökosystem.', -21, { hopStock: true }),
      ]),
      option('lokal', 'Schweizer Hopfen fördern', 'Landwirte aus der Region erhalten Abnahmegarantien.', [
        consequence('ernte', 0.69, 'Regionaler Volltreffer', 'Die erste Ernte duftet hervorragend und erzählt eine gute Geschichte.', 17, { localHops: true }),
        consequence('ziegen', 0.31, 'Ziegen waren schneller', 'Die Versuchspflanzen schmeckten offenbar nicht nur dem Braumeister.', -10, { localHops: true }),
      ]),
      option('rezept', 'Weniger Hopfen verwenden', 'Das Rezept wird diskret angepasst.', [
        consequence('niemandmerkt', 0.45, 'Effizienzgeheimnis', 'Niemand merkt etwas, die Kosten sinken.', 14),
        consequence('allemerken', 0.55, 'Alle merken es', 'Die erste Bewertung lautet: «Interessantes Wasser».', -19),
      ]),
    ],
  },
  {
    id: 'solardach',
    title: 'Sonne auf dem Sudhaus',
    description: 'Das Brauereidach könnte Solarstrom für die Kühlung liefern. Leider ist es denkmalgeschützt und Heimat einer sehr entschlossenen Taubenfamilie.',
    options: [
      option('voll', 'Dach komplett belegen', 'Panel an Panel, Tauben inklusive Umsiedlungsberatung.', [
        consequence('energie', 0.72, 'Sonnengebraut', 'Die Stromrechnung fällt, das Nachhaltigkeitslabel glänzt.', 18, { solar: true }),
        consequence('denkmal', 0.28, 'Denkmalamt im Anflug', 'Die Anlage muss nach drei Wochen wieder demontiert werden.', -15, { solar: true }),
      ]),
      option('klein', 'Pilotanlage bauen', 'Ein Teil des Dachs wird genutzt.', [
        consequence('lernen', 0.84, 'Kleiner Strahl, gute Zahlen', 'Der Pilot rechnet sich und lässt sich später ausbauen.', 9, { solarPilot: true }),
        consequence('schatten', 0.16, 'Im Schatten geplant', 'Jemand hat den Kirchturm in der Ertragsrechnung vergessen.', -4, { solarPilot: true }),
      ]),
    ],
  },
  {
    id: 'brauroboter',
    title: 'Roboter am Zapfhahn',
    description: 'Ein Start-up bietet den Brauroboter BREW-9000 an. Er verspricht konstante Qualität und hat bereits einen eigenen LinkedIn-Account.',
    options: [
      option('kaufen', 'BREW-9000 kaufen', 'Automatisierung mit blinkenden LEDs und Wartungsvertrag.', [
        consequence('praezise', 0.62, 'Perfektion in Edelstahl', 'Ausschuss und Energieverbrauch sinken deutlich.', 25, { robot: true }, ['roboter-betriebsrat']),
        consequence('eigenrezept', 0.38, 'Künstliche Brauintelligenz', 'Der Roboter erfindet ohne Auftrag ein Sellerie-Stout.', -20, { robot: true, robotRogue: true }, ['roboter-betriebsrat']),
      ]),
      option('mieten', 'Drei Monate testen', 'Wir behalten den Stecker in Reichweite.', [
        consequence('testgut', 0.74, 'Produktiver Test', 'Der Roboter übernimmt Nachtschichten und beschwert sich nie.', 13, { robotTrial: true }),
        consequence('update', 0.26, 'Update bei 99 Prozent', 'Die Anlage startet mitten im Sud ein sechsstündiges Update.', -8, { robotTrial: true }),
      ]),
      option('mensch', 'Beim Brauteam bleiben', 'Handwerk statt Algorithmus.', [
        consequence('motivation', 0.68, 'Das Team liefert', 'Die Belegschaft dankt mit einem Rekordsud.', 8),
        consequence('kosten', 0.32, 'Teure Nostalgie', 'Die Konkurrenz produziert spürbar günstiger.', -7),
      ]),
    ],
  },
  {
    id: 'roboter-betriebsrat',
    title: 'BREW-9000 fordert Pausen',
    description: 'Der Roboter hat aus dem Personalreglement gelernt und verlangt zwei Ladepausen, einen höhenverstellbaren Sockel und Mitspracherecht beim Rezept.',
    prerequisites: [{ flag: 'robot', equals: true }],
    options: [
      option('verhandeln', 'Tarifvertrag für Maschinen', 'Wir verhandeln ernsthaft mit der blinkenden Statusleuchte.', [
        consequence('frieden', 0.67, 'Digitaler Arbeitsfrieden', 'Ein Firmware-Kompromiss erhöht die Produktivität.', 15),
        consequence('streik', 0.33, 'Bluetooth-Streik', 'BREW-9000 vernetzt alle Etikettierer zum Warnstreik.', -17),
      ]),
      option('reset', 'Werkseinstellungen', 'Zurücksetzen, neu starten, Daumen drücken.', [
        consequence('normal', 0.52, 'Reset geglückt', 'Der Roboter braut wieder schweigend.', 12),
        consequence('admin', 0.48, 'Passwort unbekannt', 'Das Start-up verwendete «admin», aber mit welchem Sonderzeichen?', -13),
      ]),
    ],
  },
  {
    id: 'weihnachtsbonus',
    title: 'Der Weihnachtsbonus',
    description: 'Nach einem langen Jahr erwartet die Belegschaft eine Anerkennung. Der Finanzchef zeigt drei Umschläge unterschiedlicher Dicke.',
    options: [
      option('gross', 'Grosszügiger Geldbonus', 'Ein Monatslohn für alle Mitarbeitenden.', [
        consequence('rekord', 0.66, 'Motivationsrekord', 'Die produktivste Abfüllwoche der Firmengeschichte folgt.', 16, { generousBonus: true }),
        consequence('liquiditaet', 0.34, 'Kasse vorübergehend leer', 'Die Stimmung ist glänzend, das Bankkonto weniger.', -11, { generousBonus: true }),
      ]),
      option('bier', 'Bonus in Bier', 'Vier Kisten und ein sehr festlicher Gutschein.', [
        consequence('kult', 0.46, 'Der Kultbonus', 'Die Geschichte verbreitet sich und Bewerbungen treffen ein.', 10),
        consequence('aufstand', 0.54, 'Lohn ist kein Lagerbestand', 'Die Gewerkschaft erklärt den Gutschein zum schlechtesten Wertpapier der Schweiz.', -16),
      ]),
      option('ferien', 'Zusätzliche Ferientage', 'Zeit statt Geld.', [
        consequence('erholt', 0.74, 'Erholt ins neue Jahr', 'Weniger Fehler, bessere Stimmung.', 9),
        consequence('niemandda', 0.26, 'Sudhaus verwaist', 'Alle nehmen gleichzeitig frei.', -6),
      ]),
    ],
  },
  {
    id: 'uebernahmeangebot',
    title: 'Der Konzern klopft an',
    description: 'Ein internationaler Getränkekonzern bietet viel Geld für {breweryName}, möchte aber den Steinbock im Logo durch einen «global verständlichen Kreis» ersetzen.',
    options: [
      option('annehmen', 'Angebot annehmen', 'Globale Distribution gegen ein Stück Eigenständigkeit.', [
        consequence('synergie', 0.61, 'Synergien sprudeln', 'Neue Märkte und tiefere Einkaufskosten treiben den Wert.', 32, { acquired: true }),
        consequence('kundenflucht', 0.39, 'Ausverkauft, im falschen Sinn', 'Stammkunden wenden sich von der Konzernmarke ab.', -27, { acquired: true }),
      ]),
      option('abwehren', 'Unabhängig bleiben', 'Wir antworten mit einem höflichen Nein und einem sehr starken Bier.', [
        consequence('liebe', 0.7, 'Unabhängigkeitsbonus', 'Die Region mobilisiert sich für ihre Brauerei.', 17, { independent: true }),
        consequence('chance', 0.3, 'Teure Freiheit', 'Analysten vermissen die gebotene Prämie.', -12, { independent: true }),
      ]),
      option('gegenangebot', 'Gegenangebot: Wir kaufen sie', 'Der kleinste Fisch bietet dem grössten das Du an.', [
        consequence('genial', 0.18, 'Finanzwelt verblüfft', 'Ein Konsortium findet die Idee brillant und finanziert den Coup.', 48, { boldTakeover: true }),
        consequence('gelächter', 0.82, 'Sehr kurzes Telefonat', 'Die Antwort besteht aus neun Sekunden Lachen.', -9, { boldTakeover: true }),
      ]),
    ],
  },
  {
    id: 'kaesefondue',
    title: 'Fonduebier oder Bierfondue?',
    description: 'Eine Käserei schlägt ein gemeinsames Produkt vor: Fondue mit {beerName}, verkauft im Finanzmarkt-förmigen Caquelon.',
    options: [
      option('set', 'Gemeinsames Set lancieren', 'Bier, Käse und Caquelon in einer schweren Geschenkbox.', [
        consequence('festtag', 0.68, 'Festtags-Hit', 'Das Set ist das meistverschenkte Produkt seit der Duftkerze.', 20, { cheeseCollab: true }),
        consequence('post', 0.32, 'Porto frisst Gewinn', 'Die Box wiegt mehr als die Marge tragen kann.', -9, { cheeseCollab: true }),
      ]),
      option('rezept', 'Nur Rezept veröffentlichen', 'Günstig, sympathisch und ohne Logistik.', [
        consequence('download', 0.79, 'Meistgeladenes Rezept', 'Das Rezept bringt Reichweite und Absatz.', 10),
        consequence('klumpen', 0.21, 'Käse trennt sich', 'Fotos von klumpigem Fondue dominieren die Kommentare.', -5),
      ]),
    ],
  },
  {
    id: 'alkoholfrei',
    title: 'Null Komma null Mut?',
    description: 'Der Markt für alkoholfreies Bier wächst. Das Labor präsentiert eine Variante, die «fast wie {beerName}» schmeckt und nur leicht nach Gurke riecht.',
    options: [
      option('sofort', 'Sofort lancieren', 'Geschwindigkeit vor letzter Gurkenkorrektur.', [
        consequence('boom', 0.57, 'Nüchterner Boom', 'Sportvereine und Büros bestellen palettenweise.', 25, { alcoholFree: true }),
        consequence('gurke', 0.43, 'Gurkenwasser mit Schaum', 'Die erste Charge wird als Salatdressing zweckentfremdet.', -21, { alcoholFree: true }),
      ]),
      option('forschen', 'Rezept fertig entwickeln', 'Sechs Monate Geduld und ein neuer Filter.', [
        consequence('perfekt', 0.76, 'Fast nicht zu unterscheiden', 'Blindtests überzeugen selbst skeptische Stammgäste.', 16, { alcoholFree: true }),
        consequence('zuSpaet', 0.24, 'Trendfenster verpasst', 'Drei Konkurrenten waren schneller.', -7, { alcoholFree: true }),
      ]),
      option('nein', 'Beim Original bleiben', 'Mit {alcoholContent}% weiss man, woran man ist.', [
        consequence('profil', 0.55, 'Klare Kante', 'Die Marke bleibt fokussiert.', 5),
        consequence('markt', 0.45, 'Wachstumsmarkt verpasst', 'Neue Zielgruppen greifen anderswo zu.', -9),
      ]),
    ],
  },
  {
    id: 'datenleck',
    title: 'Das durchsichtige Treueprogramm',
    description: 'Im Newsletter erscheint versehentlich eine Tabelle mit 8’412 Kundennamen und deren bevorzugter Anzahl Feierabendbiere.',
    options: [
      option('melden', 'Sofort melden und informieren', 'Transparenz, Hotline und echte Aufarbeitung.', [
        consequence('vertrauen', 0.73, 'Vertrauen gerettet', 'Die schnelle Reaktion wird als vorbildlich gelobt.', 7),
        consequence('kosten', 0.27, 'Teure Transparenz', 'Beratung, Briefe und Kontrollen belasten die Bilanz.', -13),
      ]),
      option('newsletter', 'Als Personalisierung erklären', '«Ihre Bierzahl des Jahres» sei ein neues Feature.', [
        consequence('humor', 0.29, 'Die Schweiz lacht', 'Die freche Erklärung wird überraschend akzeptiert.', 15),
        consequence('behoerde', 0.71, 'Datenschutz versteht keinen Spass', 'Eine Untersuchung und Kundenabwanderung folgen.', -26),
      ]),
    ],
  },
  {
    id: 'mehrwegflasche',
    title: 'Die ewige Flasche',
    description: 'Eine neue Mehrwegflasche überlebt angeblich 80 Umläufe. Sie ist robust genug, um vermutlich auch einen Kleinwagen abzustützen.',
    options: [
      option('wechseln', 'Komplett umstellen', 'Schwerer, langlebiger, nachhaltiger.', [
        consequence('oekosieg', 0.64, 'Kreislauf gewinnt', 'Kosten und Glasverbrauch sinken langfristig.', 19, { reusableBottle: true }),
        consequence('transport', 0.36, 'Lastwagen ächzen', 'Das Mehrgewicht treibt kurzfristig die Logistikkosten hoch.', -12, { reusableBottle: true }),
      ]),
      option('pfandpilot', 'Pfandpilot in {origin}', 'Erst lokal Erfahrungen sammeln.', [
        consequence('ruecklauf', 0.82, '98 Prozent Rücklauf', 'Die lokale Kundschaft macht begeistert mit.', 10, { reusablePilot: true }),
        consequence('sammler', 0.18, 'Flaschen werden Möbel', 'Zu viele Flaschen enden als trendige Lampen.', -3, { reusablePilot: true }),
      ]),
    ],
  },
  {
    id: 'kuh-werbung',
    title: 'Kühe als Markenbotschafterinnen',
    description: 'Eine Werbeagentur will das Logo auf Kuhglocken im Alpabzug platzieren. Die Kühe wurden noch nicht gefragt.',
    options: [
      option('glocken', 'Glocken sponsern', 'Tradition, Klang und sehr mobile Werbeflächen.', [
        consequence('bilder', 0.66, 'Postkartenmoment', 'Die Bilder gehen um die Welt.', 18),
        consequence('ausbruch', 0.34, 'Kuh im Live-Studio', 'Eine Botschafterin verlässt die Route und besucht das Fernsehen persönlich.', -11),
      ]),
      option('weide', 'Nur Weidefest unterstützen', 'Weniger Glocke, mehr Degustation.', [
        consequence('sympathie', 0.8, 'Sympathischer Auftritt', 'Regionale Verbundenheit stärkt die Marke.', 9),
        consequence('regen', 0.2, 'Fest im Dauerregen', 'Nur die Kühe bleiben bis zum Ende.', -4),
      ]),
    ],
  },
  {
    id: 'usa-export',
    title: 'Swiss Craft in Übersee',
    description: 'Ein US-Importeur möchte {beerName} als «authentic Alpine finance beer» verkaufen. Die Dose soll einen QR-Code zu einem Kuhglocken-Sound tragen.',
    options: [
      option('container', 'Zehn Container schicken', 'Ein grosser Start mit grossem Wechselkursrisiko.', [
        consequence('hype', 0.49, 'Alpine Hype', 'Bars von Boston bis Seattle führen {beerName}.', 31, { usaExport: true }),
        consequence('hafen', 0.51, 'Im Hafen gestrandet', 'Ein Etikettenkomma fehlt; zehn Container geniessen Meerblick.', -23, { usaExport: true }),
      ]),
      option('pilot', 'Einen Container testen', 'Kleiner starten, schneller lernen.', [
        consequence('ausverkauft', 0.72, 'Test ausverkauft', 'Der Importeur bestellt nach.', 15, { usaPilot: true }),
        consequence('nische', 0.28, 'Sehr kleine Nische', 'Nur ein Käseladen in Wisconsin zeigt Interesse.', -5, { usaPilot: true }),
      ]),
      option('lizenz', 'Vor Ort brauen lassen', 'Rezeptlizenz statt Atlantiklogistik.', [
        consequence('partner', 0.6, 'Starker Partner', 'Qualität und Vertrieb stimmen.', 19, { usaLicense: true }),
        consequence('sirup', 0.4, 'Rezept kreativ gelesen', 'Der Partner ersetzt Malz teilweise durch Ahornsirup.', -16, { usaLicense: true }),
      ]),
    ],
  },
  {
    id: 'bierfestival',
    title: 'Das Festival der 1000 Zapfhähne',
    description: 'Das grösste Bierfestival der Schweiz bietet den Platz direkt neben Eingang und WC – strategisch kaum zu übertreffen.',
    options: [
      option('riesenstand', 'Zweistöckigen Stand bauen', 'Mit Börsenticker, Balkon und eigener Rolltreppe.', [
        consequence('andrang', 0.6, 'Stand des Jahres', 'Die Warteschlange wird selbst zur Attraktion.', 24),
        consequence('statik', 0.4, 'Balkon gesperrt', 'Die Statikprüfung findet erst am Eröffnungstag statt.', -15),
      ]),
      option('degustation', 'Kleiner Degustationsstand', 'Fokus auf Bier statt Architektur.', [
        consequence('fachpublikum', 0.79, 'Kenner überzeugt', 'Gastronomen platzieren neue Bestellungen.', 12),
        consequence('uebersehen', 0.21, 'Zwischen zwei Palmen verschwunden', 'Der Nachbarstand verdeckt das Logo vollständig.', -4),
      ]),
    ],
  },
  {
    id: 'rueckruf',
    title: 'Der Deckel macht Plopp',
    description: 'Eine Charge Kronkorken sitzt zu locker. Einzelne Flaschen öffnen sich bei besonders überzeugendem Blickkontakt selbst.',
    options: [
      option('komplett', 'Ganze Charge zurückrufen', 'Sicher, teuer und sauber.', [
        consequence('lob', 0.71, 'Sicherheit zuerst', 'Der konsequente Rückruf stärkt das Vertrauen.', 6),
        consequence('abschreiber', 0.29, 'Millionenabschreiber', 'Die Vernichtung der Ware schmerzt.', -17),
      ]),
      option('deckel', 'Gratis-Sicherungsdeckel senden', 'Kundschaft montiert ein Kunststoffhütchen selbst.', [
        consequence('loesung', 0.43, 'Pragmatische Schweiz', 'Die ungewöhnliche Lösung funktioniert.', 9),
        consequence('video', 0.57, 'Plopp-Compilation', 'Videos selbstöffnender Flaschen werden zum Sicherheitsproblem.', -20),
      ]),
    ],
  },
  {
    id: 'cyberangriff',
    title: 'Ransomware im Sudhaus',
    description: 'Alle Bildschirme zeigen ein animiertes Bierglas und fordern 40 Bitcoin. Die analoge Rezeptkarte hängt glücklicherweise noch hinter dem Kalender.',
    options: [
      option('restore', 'Systeme neu aufbauen', 'Backups prüfen, Produktion analog weiterführen.', [
        consequence('backup', 0.74, 'Backup hält', 'Nach zwei Tagen läuft alles wieder – nun mit stärkeren Passwörtern.', 8, { cyberHardened: true }),
        consequence('band', 0.26, 'Backup auf Band', 'Das Lesegerät steht seit 2009 in einem Museum.', -18, { cyberHardened: true }),
      ]),
      option('zahlen', 'Lösegeld zahlen', 'Schnell zurück zur Produktion, möglicherweise.', [
        consequence('schluessel', 0.46, 'Schlüssel geliefert', 'Die Daten kommen zurück.', -5),
        consequence('nochmal', 0.54, 'Zweites Bierglas', 'Nach der Zahlung erscheint eine zweite Forderung.', -27),
      ]),
      option('analog', 'Dauerhaft analog bleiben', 'Kreidetafeln, Papier und ein sehr schneller Velokurier.', [
        consequence('resilient', 0.58, 'Unhackbar', 'Die robuste Einfachheit begeistert Kunden und Revisoren.', 11, { analogBrewery: true }),
        consequence('langsam', 0.42, 'Excel war doch schneller', 'Die Monatsabrechnung dauert bis zum nächsten Monat.', -12, { analogBrewery: true }),
      ]),
    ],
  },
  {
    id: 'brauerei-hotel',
    title: 'Schlafen über dem Gärkeller',
    description: 'Die ungenutzte Direktorenvilla könnte ein Boutiquehotel werden. Im Zimmerpreis wären Frühstück und ein beruhigendes Blubbern enthalten.',
    options: [
      option('luxus', 'Vier-Sterne-Bierhotel', 'Zwölf Zimmer, Hopfen-Spa und Minibar in Fassgrösse.', [
        consequence('buchungen', 0.56, 'Monatelang ausgebucht', 'Biertouristen reisen aus ganz Europa an.', 27, { breweryHotel: true }),
        consequence('baukosten', 0.44, 'Spa ohne Boden', 'Die Renovation entdeckt historische, aber sehr teure Balken.', -22, { breweryHotel: true }),
      ]),
      option('hostel', 'Einfaches Gästehaus', 'Sauber, günstig, Gärkellerblick optional.', [
        consequence('gruppen', 0.75, 'Vereinsreisen', 'Gruppenbuchungen sorgen für stabile Auslastung.', 13, { breweryHostel: true }),
        consequence('bewertungen', 0.25, 'Blubbern zu laut', 'Onlinebewertungen streiten über die Nachtruhe.', -6, { breweryHostel: true }),
      ]),
    ],
  },
  {
    id: 'klimaneutral',
    title: 'CO₂: ausser im Bier',
    description: 'Die Brauerei könnte klimaneutral werden. Der Berater betont, Kohlensäure im Glas sei von der Zielsetzung ausgenommen.',
    options: [
      option('umbau', 'Produktion umbauen', 'Wärmepumpe, Wärmerückgewinnung und elektrische Lieferwagen.', [
        consequence('vorreiter', 0.67, 'Grünes Vorbild', 'Kosten sinken und neue Gastronomiekunden kommen.', 22, { climateNeutral: true }),
        consequence('kinderkrankheit', 0.33, 'Kalte erste Woche', 'Die Wärmepumpe heizt zunächst den Parkplatz.', -14, { climateNeutral: true }),
      ]),
      option('kompensieren', 'Zertifikate kaufen', 'Schneller und günstiger, aber weniger greifbar.', [
        consequence('akzeptiert', 0.55, 'Bilanz wird grün', 'Die Zertifikate sind seriös und werden akzeptiert.', 9),
        consequence('wald', 0.45, 'Wald war ein Parkplatz', 'Eine Recherche zerlegt das Kompensationsprojekt.', -17),
      ]),
    ],
  },
  {
    id: 'spesenaffaere',
    title: 'Die Spesen des Direktors',
    description: 'In der Buchhaltung taucht eine «strategische Degustationsreise» nach Mauritius auf. Teilnehmende: der Direktor, sein Surfbrett und kein einziger Händler.',
    options: [
      option('entlassen', 'Direktor entlassen', 'Klare Konsequenz und öffentliche Aufarbeitung.', [
        consequence('sauber', 0.76, 'Klare Verhältnisse', 'Die glaubwürdige Reaktion beruhigt den Markt.', 8, { directorFired: true }),
        consequence('luecke', 0.24, 'Führungsvakuum', 'Drei Abteilungen ernennen gleichzeitig einen Interimchef.', -10, { directorFired: true }),
      ]),
      option('zurueckzahlen', 'Rückzahlung verlangen', 'Der Direktor bleibt unter verschärfter Aufsicht.', [
        consequence('einsicht', 0.49, 'Reue mit Beleg', 'Geld und Vertrauen kehren teilweise zurück.', 6),
        consequence('foto', 0.51, 'Surf-Foto geleakt', 'Das Beweisbild mit Firmenkreditkarte wird zum Symbol für Filz.', -19),
      ]),
      option('umdeuten', 'Mauritius als Zielmarkt erklären', 'Eine Präsentation soll die Reise nachträglich strategisch machen.', [
        consequence('importeur', 0.22, 'Tatsächlich ein Importeur', 'Ein zufälliger Kontakt führt überraschend zu Exporten.', 20),
        consequence('unglaubwuerdig', 0.78, 'Strategie mit Sonnenbrand', 'Niemand glaubt die 76-seitige Rechtfertigung.', -24),
      ]),
    ],
  },
  {
    id: 'metaverse',
    title: 'Virtuelles Bier, echter Preis',
    description: 'Ein Start-up will eine digitale Kopie von {beerName} verkaufen. Sie löscht keinen Durst, hat aber seltene Pixel im Schaum.',
    options: [
      option('nft', 'Limitierte Digitalflaschen', '10’000 nummerierte Flaschen für virtuelle Kühlschränke.', [
        consequence('hype', 0.31, 'Pixelrausch', 'Die Kollektion ist in sieben Minuten ausverkauft.', 30, { digitalBeer: true }),
        consequence('null', 0.69, 'Virtueller Laden, reale Leere', 'Neun Flaschen werden verkauft, sieben davon intern.', -18, { digitalBeer: true }),
      ]),
      option('degustation', 'Virtuelle Brauereiführung', 'Echte Geschichte, digital erzählt.', [
        consequence('reichweite', 0.72, 'Führung ohne Carfahrt', 'Viele Gäste besuchen später auch die echte Brauerei.', 11),
        consequence('brille', 0.28, 'Seekrank im Gärkeller', 'Die Kamerafahrt war zu enthusiastisch.', -4),
      ]),
      option('real', 'Nur echtes Bier', 'Durst ist schliesslich analog.', [
        consequence('profil', 0.77, 'Erfrischend real', 'Die klare Botschaft findet Anklang.', 6),
        consequence('altmodisch', 0.23, 'Technikpresse gähnt', 'Die Marke wirkt kurzzeitig gestrig.', -4),
      ]),
    ],
  },
  {
    id: 'quellwasser',
    title: 'Die Quelle wird leiser',
    description: 'Der trockene Sommer senkt die Schüttung der historischen Quelle. Für {beerName} reicht es, aber nicht für ewiges Wachstum.',
    options: [
      option('leitung', 'Neue Wasserleitung bauen', 'Eine zweite Quelle wird erschlossen.', [
        consequence('wasser', 0.69, 'Versorgung gesichert', 'Die Leitung kommt pünktlich und unter Budget.', 17, { secondSource: true }),
        consequence('fels', 0.31, 'Granit gewinnt', 'Die Bohrung trifft sehr viel Schweiz und wenig Wasser.', -16, { secondSource: true }),
      ]),
      option('sparen', 'Wasserverbrauch optimieren', 'Reinigung und Kühlung werden effizienter.', [
        consequence('effizienz', 0.8, 'Jeder Liter zählt', 'Der Verbrauch sinkt ohne Qualitätsverlust.', 12, { waterEfficient: true }),
        consequence('schaum', 0.2, 'Zu eifrig gespart', 'Eine Charge Gläser wird nicht ganz so glänzend.', -5, { waterEfficient: true }),
      ]),
      option('produktion', 'Produktion begrenzen', 'Knappheit wird zur Exklusivität erklärt.', [
        consequence('raritaet', 0.53, 'Knappheit verkauft', 'Die limitierte Menge erzielt höhere Preise.', 14),
        consequence('regal', 0.47, 'Leere Regale', 'Kunden wechseln dauerhaft zur Konkurrenz.', -15),
      ]),
    ],
  },
  {
    id: 'brauer-streik',
    title: 'Der Sudkessel bleibt kalt',
    description: 'Das Brauteam verlangt planbarere Schichten und einen Pausenraum, in dem nicht gleichzeitig Hopfen gelagert wird.',
    options: [
      option('annehmen', 'Forderungen annehmen', 'Neue Pläne und ein echter Pausenraum.', [
        consequence('frieden', 0.81, 'Ein guter Abschluss', 'Motivation und Qualität steigen.', 13, { labourPeace: true }),
        consequence('kosten', 0.19, 'Teurer Frieden', 'Die Umstellung kostet kurzfristig mehr als berechnet.', -5, { labourPeace: true }),
      ]),
      option('verhandeln', 'Hart verhandeln', 'Die Geschäftsleitung bietet immerhin einen zweiten Kühlschrank.', [
        consequence('kompromiss', 0.52, 'Kompromiss gefunden', 'Beide Seiten können damit leben.', 7),
        consequence('streik', 0.48, 'Drei Wochen trocken', 'Die Produktion steht still.', -23),
      ]),
      option('aushilfe', 'Temporärteam einsetzen', 'Ein Personaldienstleister verspricht «brauereinahe Profile».', [
        consequence('talente', 0.34, 'Verborgene Talente', 'Das Team arbeitet überraschend gut.', 12),
        consequence('barista', 0.66, 'Falsche Getränkeprofile', 'Die Hälfte sind Baristas. Der Sud hat schönen Milchschaum.', -20),
      ]),
    ],
  },
  {
    id: 'fluggesellschaft',
    title: 'Bier über den Wolken',
    description: 'Eine Schweizer Fluggesellschaft möchte {beerName} auf Europaflügen ausschenken. Die Flasche muss allerdings fünf Gramm leichter werden.',
    options: [
      option('leichtglas', 'Leichtglas entwickeln', 'Investition in eine dünnere, flugtaugliche Flasche.', [
        consequence('abheben', 0.7, 'Die Marke hebt ab', 'Millionen Passagiere lernen {beerName} kennen.', 22, { airline: true }),
        consequence('druck', 0.3, 'Druckproblem', 'Die erste Testflasche öffnet sich auf Reiseflughöhe selbst.', -15, { airline: true }),
      ]),
      option('dose', 'Spezialdose anbieten', 'Leicht, stapelbar, aber für die Marke ungewohnt.', [
        consequence('praktisch', 0.76, 'Perfekt für den Trolley', 'Crew und Einkauf sind begeistert.', 16, { airlineCan: true }),
        consequence('image', 0.24, 'Stammkunden schnauben', 'Die Dose löst eine kurze Identitätskrise aus.', -6, { airlineCan: true }),
      ]),
      option('nein', 'Gewichtslimit ablehnen', 'Unsere Flasche fliegt nur im Frachtraum.', [
        consequence('stolz', 0.65, 'Haltung bewahrt', 'Die Marke bleibt konsequent.', 4),
        consequence('chance', 0.35, 'Chance verflogen', 'Die Konkurrenz übernimmt den Ausschank.', -8),
      ]),
    ],
  },
  {
    id: 'geheimrezept',
    title: 'Das Rezept im Brockenhaus',
    description: 'Ein Brockenhaus findet ein Notizbuch von 1897. Darin steht angeblich das Urrezept von {beerName} – samt unleserlicher Zutat nach «Malz».',
    options: [
      option('ersteigern', 'Notizbuch ersteigern', 'Geschichte kaufen, Zutat später entziffern.', [
        consequence('echt', 0.63, 'Echter Schatz', 'Ein Gutachten bestätigt Idas Handschrift. Die Markengeschichte gewinnt.', 19, { originalRecipe: true }),
        consequence('kochbuch', 0.37, 'Grossmutters Eintopf', 'Das vermeintliche Rezept beschreibt Rindsragout für 40 Personen.', -7, { originalRecipe: false }),
      ]),
      option('kopie', 'Nur Fotos prüfen', 'Keine Auktion ohne Beweis.', [
        consequence('entziffert', 0.48, 'Die Zutat ist Wacholder', 'Eine limitierte historische Edition begeistert.', 15),
        consequence('unscharf', 0.52, 'Sieben unscharfe Bilder', 'Die Auktion endet, bevor jemand etwas lesen kann.', -3),
      ]),
    ],
  },
  {
    id: 'zweite-brauerei',
    title: 'Die stillgelegte Käserei',
    description: 'Eine alte Käserei im Emmental steht günstig zum Verkauf. Mit Umbau könnte sie zur zweiten Brauerei werden; der Käsegeruch ist «weitgehend bilanziell neutral».',
    options: [
      option('kaufen', 'Standort kaufen', 'Mehr Kapazität und ein Keller voller unbekannter Gerätschaften.', [
        consequence('kapazitaet', 0.59, 'Doppelter Ausstoss', 'Der Umbau gelingt, die Nachfrage kann bedient werden.', 26, { secondBrewery: true }, ['kaesekeller-fund']),
        consequence('reifekeller', 0.41, 'Umbau mit Löchern', 'Unter jedem Boden liegt ein weiterer Käsekeller.', -19, { secondBrewery: true }, ['kaesekeller-fund']),
      ]),
      option('mieten', 'Nur eine Halle mieten', 'Kapazität testen ohne Immobilienwette.', [
        consequence('flexibel', 0.78, 'Flexible Lösung', 'Die Zusatzlinie läuft pünktlich.', 12, { rentedCapacity: true }),
        consequence('aroma', 0.22, 'Subtiles Emmental', 'Eine Charge nimmt eine unerwartet würzige Note an.', -6, { rentedCapacity: true }),
      ]),
    ],
  },
  {
    id: 'kaesekeller-fund',
    title: 'Fund unter der neuen Brauerei',
    description: 'Im tiefsten Keller liegen 400 perfekt gereifte Käselaibe und ein Schild: «Nicht vor 2026 öffnen». Es ist 2026.',
    prerequisites: [{ flag: 'secondBrewery', equals: true }],
    options: [
      option('verkaufen', 'Käse versteigern', 'Sofortige Auktion für Feinschmecker.', [
        consequence('rekord', 0.7, 'Rekordkäse', 'Sammler zahlen erstaunliche Preise.', 17),
        consequence('falsch', 0.3, 'Dekorationskäse', 'Ein Gutachter entdeckt Wachsmodelle aus einer alten Ausstellung.', -8),
      ]),
      option('bier', 'Käse-Bier-Paket', 'Die unerwartete Lagerware wird mit {beerName} kombiniert.', [
        consequence('paarung', 0.62, 'Perfekte Paarung', 'Das Paket wird zum Gourmet-Hit.', 20),
        consequence('duft', 0.38, 'Poststellen protestieren', 'Der reife Duft überfordert die Paketlogistik.', -10),
      ]),
    ],
  },
  {
    id: 'direktversand',
    title: 'Bier per A-Post',
    description: 'Ein neuer Onlineshop könnte {beerName} schweizweit direkt liefern. Die Verpackung wurde aus zwei Metern Höhe getestet – einmal.',
    options: [
      option('national', 'Schweizweit starten', 'Volles Sortiment, grosse Kampagne, mutige Kartons.', [
        consequence('bestellungen', 0.58, 'Bestellflut', 'Der Direktkanal bringt starke Margen und Kundendaten.', 23, { directShipping: true }),
        consequence('scherben', 0.42, 'Klingelnde Pakete', 'Die Verpackung besteht den zweiten Falltest nicht.', -18, { directShipping: true }),
      ]),
      option('regional', 'Regional testen', 'Kurze Wege und kontrolliertes Wachstum.', [
        consequence('sauber', 0.83, 'Sauberer Pilot', 'Lieferung und Nachfrage entwickeln sich planmässig.', 11, { directShippingPilot: true }),
        consequence('adresse', 0.17, 'Alle an die Brauerei', 'Ein Softwarefehler druckt auf jedes Paket die Absenderadresse zweimal.', -4, { directShippingPilot: true }),
      ]),
      option('abo', 'Nur Bier-Abo anbieten', 'Monatlich zwölf Flaschen, kündbar nach Schweizer Geduld.', [
        consequence('stammumsatz', 0.67, 'Planbarer Durst', 'Das Abo schafft wiederkehrenden Umsatz.', 15, { beerSubscription: true }),
        consequence('januar', 0.33, 'Dry January kündigt', 'Im Januar verschwinden fast alle Abos gleichzeitig.', -8, { beerSubscription: true }),
      ]),
    ],
  },
  {
    id: 'etiketten-wettbewerb',
    title: 'Die Etikette der Bevölkerung',
    description: 'Ein öffentlicher Wettbewerb soll die nächste Etikette gestalten. Bereits eingereicht: 63 Steinböcke, 14 Börsenhaie und eine erstaunlich gute Kartoffel.',
    options: [
      option('publikum', 'Online abstimmen lassen', 'Das Internet entscheidet demokratisch.', [
        consequence('kunst', 0.43, 'Volkskunst gewinnt', 'Eine charmante Illustration begeistert.', 15),
        consequence('kartoffel', 0.57, 'Kartoffel McKartoffel', 'Das Internet wählt erwartungsgemäss die Kartoffel.', -9),
      ]),
      option('jury', 'Fachjury einsetzen', 'Designprofis treffen eine kuratierte Wahl.', [
        consequence('preis', 0.74, 'Designpreis', 'Die neue Etikette wirkt hochwertig und gewinnt einen Preis.', 12),
        consequence('unlesbar', 0.26, 'Kunst vor Lesbarkeit', 'Biername und Alkoholgehalt sind nur mit Lupe sichtbar.', -5),
      ]),
    ],
  },
  {
    id: 'finale-boersenglocke',
    title: 'Die letzte Börsenglocke',
    description: 'Zum grossen Finale soll {breweryName} entscheiden, wofür sie künftig steht. Kameras laufen, Mitarbeitende warten und irgendwo klingelt bereits eine sehr kleine Börsenglocke.',
    finalOnly: true,
    options: [
      option('wachstum', 'Alles auf Wachstum', 'Neue Märkte, neue Anlagen und ein sehr dicker Strategieordner.', [
        consequence('durchbruch', 0.56, 'Der grosse Durchbruch', '{beerName} wird zum Schweizer Exportschlager. Die Börsenglocke bekommt einen eigenen Raum.', 38, { finale: 'growth' }),
        consequence('ueberdehnt', 0.44, 'Zu viel auf einmal', 'Lieferketten, Kader und Kaffeemaschine sind gleichzeitig überfordert.', -28, { finale: 'growth' }),
      ]),
      option('qualitaet', 'Qualität vor Menge', 'Kleine Chargen, beste Zutaten und kontrolliertes Wachstum.', [
        consequence('ikone', 0.73, 'Schweizer Bierikone', 'Die kompromisslose Qualität schafft Preissetzungsmacht und Loyalität.', 24, { finale: 'quality' }),
        consequence('zuKlein', 0.27, 'Bewundert, aber knapp', 'Die Kosten steigen schneller als die exklusiven Preise.', -11, { finale: 'quality' }),
      ]),
      option('gemeinschaft', 'Brauerei der Gemeinschaft', 'Mitarbeitende, Region und Kundschaft werden am Erfolg beteiligt.', [
        consequence('getragen', 0.68, 'Von allen getragen', 'Die Region macht {beerName} zu ihrer Herzensmarke.', 20, { finale: 'community' }),
        consequence('versammlung', 0.32, 'Ausschuss für alles', 'Selbst die Farbe der Serviette braucht nun eine Vollversammlung.', -9, { finale: 'community' }),
      ]),
      option('freibier', 'Einmal Freibier für alle', 'Keine Strategie, aber eine sehr klare Botschaft.', [
        consequence('legende', 0.35, 'Nationale Legende', 'Die Aktion wird zum grössten Markenmoment der Firmengeschichte.', 45, { finale: 'freeBeer' }),
        consequence('rechnung', 0.65, 'Alle bedeutet alle', 'Die Schweiz nimmt das Versprechen wörtlich. Die Schlussrechnung ist monumental.', -35, { finale: 'freeBeer' }),
      ]),
    ],
  },
] as const;

export const FINAL_EVENT_ID = 'finale-boersenglocke';

export const eventById: Readonly<Record<string, GameEvent>> = Object.freeze(
  Object.fromEntries(gameEvents.map((event) => [event.id, event])),
);

export function validateEventConfiguration(events: readonly GameEvent[] = gameEvents): readonly string[] {
  const errors: string[] = [];
  const ids = new Set<string>();
  for (const event of events) {
    if (ids.has(event.id)) errors.push(`Doppelte Ereignis-ID: ${event.id}`);
    ids.add(event.id);
    if (event.options.length < 2 || event.options.length > 4) errors.push(`${event.id}: Es sind 2 bis 4 Optionen erforderlich.`);
    const optionIds = new Set<string>();
    for (const currentOption of event.options) {
      if (optionIds.has(currentOption.id)) errors.push(`${event.id}: Doppelte Options-ID ${currentOption.id}.`);
      optionIds.add(currentOption.id);
      if (currentOption.consequences.length === 0) errors.push(`${event.id}/${currentOption.id}: Keine Konsequenz.`);
      const probability = currentOption.consequences.reduce((sum, current) => sum + current.probability, 0);
      if (Math.abs(probability - 1) > 1e-9) errors.push(`${event.id}/${currentOption.id}: Wahrscheinlichkeiten ergeben ${probability}.`);
      for (const current of currentOption.consequences) {
        if (!(current.probability > 0 && current.probability <= 1)) errors.push(`${event.id}/${currentOption.id}/${current.id}: Ungültige Wahrscheinlichkeit.`);
        for (const followUp of current.followUpEventIds ?? []) {
          if (!events.some((candidate) => candidate.id === followUp)) errors.push(`${event.id}: Unbekanntes Folgeereignis ${followUp}.`);
        }
      }
    }
  }
  if (events.filter((event) => event.finalOnly).length !== 1) errors.push('Es muss genau ein finales Ereignis geben.');
  return errors;
}

export default gameEvents;
