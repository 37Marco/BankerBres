import type { GameContent } from '../domain/types';
import { businessEvents } from './businessEvents';

export const defaultGameContent: GameContent = {
  brand: {
    industry: 'general',
    beerName: 'Nexora',
    breweryName: 'Nexora Werke AG',
    ticker: 'NXR',
    origin: 'Beispielstadt, Schweiz',
    description: 'Ein vollständig fiktives Unternehmen, das clevere Alltagsprodukte entwickelt und gelegentlich an seinen eigenen Ideen verzweifelt.',
    history: 'Nexora begann in einer erfundenen Garage mit drei Stühlen, einem kaputten Drucker und sehr viel Zuversicht. Heute steht das Unternehmen vor dem Börsengang – und ihr übernehmt den Verwaltungsrat.',
    logoUrl: '/industry-icons/general.svg',
    productImageUrl: '/industry-icons/general.svg',
  },
  introSlides: [
    { id: 'story', eyebrow: 'EINE VOLLSTÄNDIG FIKTIVE GESCHICHTE', title: 'Willkommen bei Nexora.', text: 'Ein Unternehmen mit grossen Plänen, zweifelhaften Sitzungen und einer brandneuen Aktie. Ihr übernehmt genau am Tag des Börsengangs.' },
    { id: 'company', eyebrow: 'DAS UNTERNEHMEN', title: 'Klein angefangen. Jetzt erstaunlich bewertet.', text: 'Nexora begann in einer erfundenen Garage. Nun entscheiden eure Ideen, ob daraus ein Konzern oder eine sehr teure Anekdote wird.' },
    { id: 'position', eyebrow: 'DIE AUSGANGSLAGE', title: 'Ihr besitzt gemeinsam das Unternehmen.', text: 'Jede Person startet mit 1’000 Aktien im Wert von CHF 1’000’000. Liquidität entsteht, sobald jemand Aktien verkauft.' },
    { id: 'rules', eyebrow: 'DER MARKT', title: 'Abstimmen. Ergebnis. Handeln.', text: 'Während der Entscheidung ist der Handel gesperrt. Danach öffnet sich für genau zehn Sekunden ein Handelsfenster, bevor die nächste Runde beginnt.' },
    { id: 'goal', eyebrow: 'DAS ZIEL', title: 'Am Schluss zählt das Gesamtvermögen.', text: 'Bargeld plus Marktwert deiner Aktien ergibt dein Schlussvermögen. Reagiere auf Entscheidungen und beobachte den Kurs.' },
    { id: 'tutorial', kind: 'tutorial', eyebrow: 'SO SPIELST DU AUF DEM HANDY', title: 'Die passende Ansicht erscheint automatisch.', text: 'Zuerst musst du A oder B wählen. Nach dem Ergebnis hast du zehn Sekunden Zeit, Aktien zu kaufen oder zu verkaufen. Tabs brauchst du keine.' },
  ],
  events: businessEvents,
};

export const defaultEventsJson = JSON.stringify(businessEvents, null, 2);
