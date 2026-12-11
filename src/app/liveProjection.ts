import { gameConfig } from '../config/game';
import { defaultGameContent } from '../config/content';
import { currentRound, type GameContent, type GameState } from '../domain';
import type { JsonObject, PrivatePortfolio, PublicPlayer } from '../firebase';
import type {
  LiveAward,
  LiveChartPoint,
  LivePublicState,
  LiveRankingEntry,
  LiveRoundResult,
  LiveTrade,
} from './liveTypes';

export function initialLivePublic(gameId: string, now = Date.now(), content: GameContent = defaultGameContent): LivePublicState {
  return {
    gameId,
    status: 'lobby',
    phase: 'lobby',
    round: 0,
    roundCount: gameConfig.rounds,
    revision: 0,
    tradeOpen: false,
    playerCount: 0,
    votedCount: 0,
    priceRappen: gameConfig.startingPriceCents,
    referencePriceRappen: gameConfig.startingPriceCents,
    availableShares: 0,
    totalShares: 0,
    updatedAt: now,
    players: {},
    currentEvent: null,
    chart: [],
    transactions: [],
    roundResult: null,
    results: null,
    transitionAt: null,
    message: null,
    projection: { brand: JSON.parse(JSON.stringify(content.brand)) as JsonObject },
  };
}

const publicStatus = (state: GameState): LivePublicState['status'] => {
  if (state.phase === 'introduction') return 'introduction';
  if (state.phase === 'finished') return 'finished';
  if (state.phase === 'paused') return 'paused';
  return 'playing';
};

const publicPlayersForState = (
  state: GameState,
  existingPlayers: Readonly<Record<string, PublicPlayer & JsonObject>>,
): Record<string, PublicPlayer & JsonObject> => Object.fromEntries(state.playerOrder.map((playerId) => {
  const player = state.players[playerId];
  const existing = existingPlayers[playerId];
  return [playerId, {
    id: playerId,
    displayName: player?.name ?? existing?.displayName ?? playerId,
    connected: existing?.connected ?? true,
    joinedAt: existing?.joinedAt ?? state.createdAt,
    active: true,
  } satisfies PublicPlayer & JsonObject];
}));

function roundResult(state: GameState): LiveRoundResult | undefined {
  const round = currentRound(state);
  const resolution = round.resolution;
  if (resolution === null) return undefined;
  const winner = round.event.options.find((option) => option.id === resolution.winningOptionId);
  const consequence = winner?.consequences.find((candidate) => candidate.id === resolution.consequenceId);
  return {
    round: round.number,
    eventTitle: round.event.title,
    winningOption: winner?.label ?? 'Entscheid',
    consequence: consequence === undefined
      ? 'Der Markt hat den Entscheid verarbeitet.'
      : `${consequence.headline} ${consequence.description}`,
    priceBeforeRappen: resolution.priceBeforeCents,
    priceAfterRappen: resolution.priceAfterCents,
    voteDistribution: round.event.options.map((option) => ({
      id: option.id,
      label: option.label,
      votes: resolution.voteCounts[option.id] ?? 0,
    })),
  };
}

const awardDefinitions = {
  wolfOfBeerStreet: ['Goldener Geldsack', 'Hat gewonnen und behauptet selbstverständlich, es sei ausschliesslich Können gewesen.'],
  biggestLoss: ['Ehrenpreis fürs Verbrennen', 'Hat am meisten Vermögen angezündet. Die Börse bedankt sich für die grosszügige Spende.'],
  diamondHands: ['Betonhände', 'Hielt die Aktien fest, als wären es das WLAN-Passwort und der letzte Snack zugleich.'],
  biggestShareholder: ['Grösster Aktionär', 'Die meisten Aktien beim Börsenschluss.'],
  highestTradingVolume: ['Höchstes Handelsvolumen', 'Den meisten Umsatz an der Unternehmensbörse erzeugt.'],
  bestSellingTiming: ['Bestes Verkaufstiming', 'Den höchsten Verkaufskurs erzielt.'],
} as const;

function finalProjection(state: GameState): LivePublicState['results'] | undefined {
  const results = state.finalResults;
  if (results === null) return undefined;
  const rankings: LiveRankingEntry[] = results.rankings.map((entry) => ({
    rank: entry.rank,
    playerId: entry.playerId,
    playerName: entry.playerName,
    wealthRappen: entry.wealthCents,
    profitRappen: entry.profitCents,
    profitPercent: entry.profitPercent,
    cashRappen: entry.cashCents,
    shares: entry.shares,
  }));
  const awards: LiveAward[] = (Object.keys(awardDefinitions) as Array<keyof typeof awardDefinitions>).map((key) => ({
    id: key,
    title: awardDefinitions[key][0],
    detail: awardDefinitions[key][1],
    playerName: state.players[results.awards[key]]?.name ?? results.awards[key],
  }));
  return { rankings, awards, finalCompanyValueRappen: results.finalCompanyValueCents };
}

export function projectLivePublic(
  state: GameState,
  existingPlayers: Readonly<Record<string, PublicPlayer & JsonObject>>,
  revision: number,
  transitionAt?: number,
): LivePublicState {
  const round = currentRound(state);
  const result = roundResult(state);
  const final = finalProjection(state);
  const chart: LiveChartPoint[] = state.chart.map((point) => ({
    id: point.id,
    at: point.at,
    priceRappen: point.priceCents,
    kind: point.kind,
    ...(point.roundNumber === undefined ? {} : { roundNumber: point.roundNumber }),
  }));
  const transactions: LiveTrade[] = state.trades.slice(-30).map((trade) => ({
    id: trade.id,
    side: trade.side,
    quantity: trade.quantity,
    averagePriceRappen: trade.averagePriceCents,
    executedAt: trade.executedAt,
  }));
  return {
    gameId: state.id,
    status: publicStatus(state),
    phase: state.phase,
    round: round.number,
    roundCount: gameConfig.rounds,
    revision,
    tradeOpen: state.marketOpen && state.phase === 'result',
    playerCount: state.playerOrder.length,
    votedCount: Object.keys(round.votes).length,
    priceRappen: state.currentPriceCents,
    referencePriceRappen: state.fundamentalPriceCents,
    availableShares: state.availableShares,
    totalShares: state.totalShares,
    updatedAt: state.updatedAt,
    players: publicPlayersForState(state, existingPlayers),
    currentEvent: {
      id: round.event.id,
      title: round.event.title,
      description: round.event.description,
      options: round.event.options.map((option) => ({
        id: option.id,
        label: option.label,
        description: option.description,
      })),
    },
    chart,
    transactions,
    roundResult: result ?? null,
    results: final ?? null,
    transitionAt: transitionAt ?? null,
    message: null,
    projection: { brand: JSON.parse(JSON.stringify(state.content?.brand ?? defaultGameContent.brand)) as JsonObject },
  };
}

export function projectPortfolio(state: GameState, playerId: string): PrivatePortfolio {
  const player = state.players[playerId];
  if (player === undefined) throw new Error('Spieler nicht gefunden.');
  return {
    playerId,
    cashRappen: player.cashCents,
    shares: player.shares,
    tradingVolumeRappen: player.tradingVolumeCents,
    updatedAt: state.updatedAt,
  };
}

export function hostStateJson(state: GameState): JsonObject {
  return JSON.parse(JSON.stringify({ gameState: state })) as JsonObject;
}
