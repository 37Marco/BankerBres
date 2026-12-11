import { beerConfig } from '../config/beer';
import { gameConfig } from '../config/game';
import { defaultGameContent } from '../config/content';
import type {
  AwardView,
  BrandInfo,
  ChartPoint,
  EventView,
  MarketSnapshot,
  PlayerPortfolio,
  QuoteView,
  RankingEntry as UiRankingEntry,
  RoundResultViewModel,
  TradeFeedItem,
  TradeSide,
} from '../components/ui-types';
import type { GameContent } from '../domain';
import type { IntroSlide } from '../pages/IntroPresentationPage';
import {
  currentRound,
  getOrderQuote,
  maximumPlayerBuyQuantity,
  type GameAwards,
  type GameState,
  type PlayerState,
} from '../domain';

const centsToFrancs = (cents: number): number => cents / 100;

export const brandView: BrandInfo = {
  appName: 'BankerBres',
  beerName: defaultGameContent.brand.beerName,
  breweryName: defaultGameContent.brand.breweryName,
  ticker: defaultGameContent.brand.ticker,
  logoUrl: defaultGameContent.brand.logoUrl,
  productImageUrl: defaultGameContent.brand.productImageUrl,
  accentColor: beerConfig.colours.primary,
};

export function brandViewForContent(content: GameContent): BrandInfo {
  return {
    appName: 'BankerBres',
    beerName: content.brand.beerName,
    breweryName: content.brand.breweryName,
    ticker: content.brand.ticker,
    logoUrl: content.brand.logoUrl,
    productImageUrl: content.brand.productImageUrl,
    accentColor: beerConfig.colours.primary,
  };
}

export function introSlidesForContent(content: GameContent): IntroSlide[] {
  return content.introSlides.map((slide) => slide.kind === 'tutorial'
    ? { ...slide, title: 'Die passende Ansicht erscheint automatisch.', text: 'Zuerst musst du A oder B wählen. Nach dem Ergebnis hast du zehn Sekunden Zeit, Aktien zu kaufen oder zu verkaufen. Tabs brauchst du keine.', imageUrl: content.brand.productImageUrl }
    : { ...slide, imageUrl: content.brand.productImageUrl });
}

export function tickerItemsForContent(content: GameContent): string[] {
  return [
    `${content.brand.ticker} startet bei CHF 1’000.00`,
    `${content.brand.beerName} aus ${content.brand.origin}`,
    'Hinweis der Börsenaufsicht: Gute Stimmung ist kein Anlageprospekt.',
  ];
}

export const legacyBeerIntroSlides: IntroSlide[] = [
  {
    id: 'beer',
    eyebrow: 'DIE GESCHICHTE BEGINNT IN MUTTENZ',
    title: 'Aus Zipfelbier wird für heute Zbier.',
    text: `${beerConfig.description} Ihr übernehmt die Brauerei genau in dem Moment, in dem sie an die Börse geht.`,
    imageUrl: beerConfig.productImageUrl,
    facts: [
      { label: 'Stil', value: beerConfig.style },
      { label: 'Alkohol', value: `${beerConfig.alcoholContent.toLocaleString('de-CH')} % vol.` },
      { label: 'Flasche', value: `${beerConfig.bottleSizeCl} cl` },
    ],
  },
  {
    id: 'brewery',
    eyebrow: 'DIE BRAUEREI',
    title: 'Klein angefangen. Jetzt völlig überbewertet.',
    text: beerConfig.history,
    facts: [
      { label: 'Gegründet', value: String(beerConfig.foundedYear) },
      { label: 'Herkunft', value: `${beerConfig.origin}, ${beerConfig.country}` },
      { label: 'Kürzel', value: beerConfig.ticker },
    ],
  },
  {
    id: 'position',
    eyebrow: 'DIE AUSGANGSLAGE',
    title: 'Ihr besitzt die ganze Brauerei.',
    text: `Jede Person startet mit ${gameConfig.startingSharesPerPlayer.toLocaleString('de-CH')} Aktien im Wert von CHF 1’000’000. Der Marktbestand ist zunächst leer – Liquidität entsteht erst, wenn jemand verkauft.`,
  },
  {
    id: 'rules',
    eyebrow: 'DER MARKT',
    title: 'Handeln. Diskutieren. Entscheiden.',
    text: 'Während der Entscheidung ist der Handel gesperrt. Nach dem Ergebnis öffnet sich für genau zehn Sekunden das Handelsfenster.',
  },
  {
    id: 'goal',
    eyebrow: 'DAS ZIEL',
    title: 'Am Schluss zählt nur das Vermögen.',
    text: 'Bargeld plus Marktwert deiner Aktien ergibt dein Schlussvermögen. Verkaufe vor schlechten Entscheiden, steige günstiger wieder ein – oder halte durch, wenn du Nerven aus Stahl hast.',
  },
  {
    id: 'tutorial',
    kind: 'tutorial',
    eyebrow: 'SO SPIELST DU AUF DEM HANDY',
    title: 'Die passende Ansicht erscheint automatisch.',
    text: 'Zuerst musst du A oder B wählen. Nach dem Ergebnis hast du zehn Sekunden Zeit, Aktien zu kaufen oder zu verkaufen. Tabs brauchst du keine.',
  },
];

export const introSlides: IntroSlide[] = introSlidesForContent(defaultGameContent);

export function toMarketView(state: GameState): MarketSnapshot {
  const startPrice = gameConfig.startingPriceCents;
  const changeAmountCents = state.currentPriceCents - startPrice;
  return {
    price: centsToFrancs(state.currentPriceCents),
    changeAmount: centsToFrancs(changeAmountCents),
    changePercent: startPrice === 0 ? 0 : (changeAmountCents / startPrice) * 100,
    marketValue: centsToFrancs(state.currentPriceCents * state.totalShares),
    availableShares: state.availableShares,
    totalShares: state.totalShares,
    isOpen: state.marketOpen,
  };
}

export function toChartView(state: GameState): ChartPoint[] {
  return state.chart.map((point) => ({
    id: point.id,
    timestamp: point.at,
    price: centsToFrancs(point.priceCents),
    kind: point.kind === 'decision' || point.kind === 'start' ? point.kind : 'trade',
    label: point.kind === 'decision' ? `Entscheid Runde ${point.roundNumber ?? ''}`.trim() : undefined,
  }));
}

export function toEventView(state: GameState, selectedOptionId?: string): EventView {
  const round = currentRound(state);
  const totalVotes = Object.keys(round.votes).length;
  return {
    id: round.event.id,
    eyebrow: `UNTERNEHMENSENTSCHEID · RUNDE ${round.number}`,
    title: round.event.title,
    description: round.event.description,
    options: round.event.options.slice(0, 2).map((option) => {
      const count = round.resolution?.voteCounts[option.id];
      return {
        id: option.id,
        title: option.label,
        description: option.description,
        selected: selectedOptionId === option.id,
        voteCount: count,
        votePercent: count === undefined || totalVotes === 0 ? undefined : (count / totalVotes) * 100,
        disabled: state.phase !== 'decision',
      };
    }),
  };
}

export function toPortfolioView(state: GameState, player: PlayerState): PlayerPortfolio {
  const wealthCents = player.cashCents + player.shares * state.currentPriceCents;
  const profitCents = wealthCents - player.initialWealthCents;
  return {
    playerName: player.name,
    cash: centsToFrancs(player.cashCents),
    shares: player.shares,
    wealth: centsToFrancs(wealthCents),
    profitAmount: centsToFrancs(profitCents),
    profitPercent: player.initialWealthCents === 0 ? 0 : (profitCents / player.initialWealthCents) * 100,
  };
}

export function maximumQuantity(state: GameState, playerId: string, side: TradeSide): number {
  const player = state.players[playerId];
  if (player === undefined) return 0;
  return side === 'sell' ? player.shares : maximumPlayerBuyQuantity(state, playerId);
}

export function toQuoteView(state: GameState, playerId: string, side: TradeSide, requestedQuantity: number): QuoteView {
  const maxQuantity = maximumQuantity(state, playerId, side);
  const quantity = Math.max(0, Math.min(maxQuantity, Math.floor(requestedQuantity)));
  if (quantity === 0) {
    return {
      side,
      quantity,
      maxQuantity,
      averagePrice: centsToFrancs(state.currentPriceCents),
      total: 0,
      projectedPrice: centsToFrancs(state.currentPriceCents),
      message: maxQuantity === 0
        ? side === 'buy' ? 'Aktuell fehlt Bargeld oder Marktbestand für einen Kauf.' : 'Du hältst keine Aktien zum Verkaufen.'
        : undefined,
    };
  }
  const quote = getOrderQuote(state, { playerId, side, quantity });
  return {
    side,
    quantity,
    maxQuantity,
    averagePrice: centsToFrancs(quote.averagePriceCents),
    total: centsToFrancs(quote.totalCents),
    projectedPrice: centsToFrancs(quote.priceAfterCents),
  };
}

export function votesCast(state: GameState): number {
  return Object.keys(currentRound(state).votes).length;
}

export function toTradeFeed(state: GameState, limit = 8): TradeFeedItem[] {
  return state.trades.slice(-limit).reverse().map((trade) => ({
    id: trade.id,
    side: trade.side,
    quantity: trade.quantity,
    price: centsToFrancs(trade.averagePriceCents),
    timeLabel: new Date(trade.executedAt).toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
  }));
}

export function toRoundResultView(state: GameState): RoundResultViewModel {
  const round = currentRound(state);
  const resolution = round.resolution;
  if (resolution === null) throw new Error('Die aktuelle Runde besitzt noch kein Resultat.');
  const winner = round.event.options.find((option) => option.id === resolution.winningOptionId);
  const consequence = winner?.consequences.find((item) => item.id === resolution.consequenceId);
  const totalVotes = Object.values(resolution.voteCounts).reduce((sum, count) => sum + count, 0);
  const before = resolution.priceBeforeCents;
  return {
    round: round.number,
    totalRounds: gameConfig.rounds,
    eventTitle: round.event.title,
    winningOption: winner?.label ?? 'Entscheid',
    consequence: consequence === undefined ? 'Der Markt hat den Entscheid verarbeitet.' : `${consequence.headline} ${consequence.description}`,
    priceBefore: centsToFrancs(before),
    priceAfter: centsToFrancs(resolution.priceAfterCents),
    changePercent: before === 0 ? 0 : ((resolution.priceAfterCents - before) / before) * 100,
    voteDistribution: round.event.options.slice(0, 2).map((option) => {
      const count = resolution.voteCounts[option.id] ?? 0;
      return {
        id: option.id,
        label: option.label,
        votes: count,
        percent: totalVotes === 0 ? 0 : Math.round((count / totalVotes) * 100),
      };
    }),
  };
}

const awardMetadata: Readonly<Record<keyof GameAwards, { title: string; detail: string }>> = {
  wolfOfBeerStreet: { title: 'Goldener Geldsack', detail: 'Hat gewonnen und behauptet selbstverständlich, es sei ausschliesslich Können gewesen.' },
  biggestLoss: { title: 'Ehrenpreis fürs Verbrennen', detail: 'Hat am meisten Vermögen angezündet. Die Börse bedankt sich für die grosszügige Spende.' },
  diamondHands: { title: 'Betonhände', detail: 'Hielt die Aktien fest, als wären es das WLAN-Passwort und der letzte Snack zugleich.' },
  biggestShareholder: { title: 'Grösster Aktionär', detail: 'Besitzt beim Börsenschluss die meisten Aktien.' },
  highestTradingVolume: { title: 'Höchstes Handelsvolumen', detail: 'Hat die Unternehmensbörse mit besonders viel Umsatz versorgt.' },
  bestSellingTiming: { title: 'Bestes Verkaufstiming', detail: 'Erzielte den höchsten durchschnittlichen Verkaufskurs.' },
};

export function toFinalViews(state: GameState, currentPlayerId?: string): {
  ranking: UiRankingEntry[];
  awards: AwardView[];
  finalMarketValue: number;
} {
  const results = state.finalResults;
  if (results === null) throw new Error('Die Schlussauswertung ist noch nicht verfügbar.');
  const ranking = results.rankings.map((entry) => ({
    id: entry.playerId,
    rank: entry.rank,
    name: entry.playerName,
    wealth: centsToFrancs(entry.wealthCents),
    profitAmount: centsToFrancs(entry.profitCents),
    profitPercent: entry.profitPercent,
    shares: entry.shares,
    cash: centsToFrancs(entry.cashCents),
    isCurrentPlayer: entry.playerId === currentPlayerId,
  }));
  const awards = (Object.keys(awardMetadata) as Array<keyof GameAwards>).map((key) => {
    const playerId = results.awards[key];
    const metadata = awardMetadata[key];
    return {
      id: key,
      title: metadata.title,
      playerName: state.players[playerId]?.name ?? playerId,
      detail: metadata.detail,
    };
  });
  return { ranking, awards, finalMarketValue: centsToFrancs(results.finalCompanyValueCents) };
}

export const legacyBeerTickerItems = [
  `${beerConfig.ticker} startet bei CHF 1’000.00`,
  `${beerConfig.beerName}: ${beerConfig.style} aus ${beerConfig.origin}`,
  'Hinweis der Börsenaufsicht: Gute Stimmung ist kein Anlageprospekt.',
  beerConfig.facts[0] ?? 'Alle Angaben ohne Gewähr und mit Schaumkrone.',
];

export const tickerItems = tickerItemsForContent(defaultGameContent);
