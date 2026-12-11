export interface BeerBrandColours {
  readonly primary: string;
  readonly secondary: string;
  readonly accent: string;
  readonly background: string;
  readonly positive: string;
  readonly negative: string;
}

export interface BeerConfig {
  readonly beerName: string;
  readonly breweryName: string;
  readonly ticker: string;
  readonly country: string;
  readonly origin: string;
  readonly foundedYear: number;
  readonly alcoholContent: number;
  readonly style: string;
  readonly bottleSizeCl: number;
  readonly history: string;
  readonly description: string;
  readonly facts: readonly string[];
  readonly logoUrl: string;
  readonly productImageUrl: string;
  readonly colours: BeerBrandColours;
}

/** Für das Spiel verfremdete Hommage an das Muttenzer Zipfelbier. */
export const beerConfig: BeerConfig = {
  beerName: 'Zbier',
  breweryName: 'Zbier Brauerei Muttenz',
  ticker: 'ZBIR',
  country: 'Schweiz',
  origin: 'Muttenz BL',
  foundedYear: 2020,
  alcoholContent: 5.2,
  style: 'Amber Lager',
  bottleSizeCl: 33,
  history:
    'In Muttenz begann alles als kleines, vom Zipfelbier inspiriertes Feierabendprojekt. Für dieses Spiel heisst die junge Marke einfach Zbier. Jetzt soll aus dem lokalen Geheimtipp plötzlich eine börsenreife Brauerei werden – und ausgerechnet ihr sitzt im Verwaltungsrat.',
  description:
    'Ein unkompliziertes Muttenzer Lager: goldfarben, frisch und genau seriös genug, bis der Verwaltungsrat seine erste Idee nach dem dritten Bier hat.',
  facts: [
    'Zbier ist für das Spiel der kurze Name unserer Muttenzer Biergeschichte.',
    'Die Geschäftsleitung besteht heute Abend aus allen Mitspielenden.',
    'Jede gute und schlechte Idee verändert sofort den Aktienkurs.',
    'Der Sitzungskühlschrank gilt offiziell als strategische Reserve.',
  ],
  logoUrl: '/beer-logo.svg',
  productImageUrl: '/beer-bottle.svg',
  colours: {
    primary: '#D99A2B',
    secondary: '#6E2F1A',
    accent: '#F4D58D',
    background: '#101418',
    positive: '#29C17E',
    negative: '#EF5B5B',
  },
};

export default beerConfig;
