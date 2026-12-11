import { gameConfig, type GameConfig } from '../config/game';
import { defaultGameContent } from '../config/content';
import { chooseWeightedConsequence, selectNextRound } from './events';
import { marketPriceCents, maximumBuyQuantity, quoteOrder } from './market';
import { createRandomState, randomIndex } from './random';
import { calculateFinalResults } from './rankings';
import {
  DomainError,
  type GamePhase,
  type GameContent,
  type GameRound,
  type GameState,
  type OrderQuote,
  type OrderRequest,
  type PlayerInput,
  type PlayerState,
  type TradeRecord,
  type VoteRecord,
} from './types';

export interface ProcessOrderResult {
  readonly state: GameState;
  readonly trade: TradeRecord;
  readonly duplicate: boolean;
}

function validatePlayers(inputs: readonly PlayerInput[], config: GameConfig): void {
  if (inputs.length < config.minPlayers || inputs.length > config.maxPlayers) {
    throw new DomainError('INVALID_PLAYER_COUNT', `Es sind ${config.minPlayers} bis ${config.maxPlayers} Spieler erforderlich.`);
  }
  const ids = new Set<string>();
  const names = new Set<string>();
  for (const input of inputs) {
    const id = input.id.trim();
    const name = input.name.trim();
    if (id.length === 0 || name.length === 0) throw new DomainError('INVALID_PLAYER', 'Spieler-ID und Name dürfen nicht leer sein.');
    const normalizedName = name.toLocaleLowerCase('de-CH');
    if (ids.has(id)) throw new DomainError('DUPLICATE_PLAYER_ID', `Doppelte Spieler-ID: ${id}`);
    if (names.has(normalizedName)) throw new DomainError('DUPLICATE_PLAYER_NAME', `Doppelter Anzeigename: ${name}`);
    ids.add(id);
    names.add(normalizedName);
  }
}

function createPlayer(input: PlayerInput, config: GameConfig): PlayerState {
  return {
    id: input.id.trim(),
    name: input.name.trim(),
    cashCents: 0,
    shares: config.startingSharesPerPlayer,
    initialWealthCents: config.startingSharesPerPlayer * config.startingPriceCents,
    tradingVolumeCents: 0,
    boughtShares: 0,
    soldShares: 0,
    tradeCount: 0,
    peakShares: config.startingSharesPerPlayer,
    lowestShares: config.startingSharesPerPlayer,
    bestSalePriceCents: null,
    suspendedFromVoting: false,
  };
}

export function createInitialGameState(
  id: string,
  inputs: readonly PlayerInput[],
  seed: string | number = id,
  now = Date.now(),
  config: GameConfig = gameConfig,
  content: GameContent = defaultGameContent,
): GameState {
  validatePlayers(inputs, config);
  if (id.trim().length === 0) throw new DomainError('INVALID_GAME_ID', 'Die Spiel-ID darf nicht leer sein.');
  const players = Object.fromEntries(inputs.map((input) => [input.id.trim(), createPlayer(input, config)]));
  const totalShares = inputs.length * config.startingSharesPerPlayer;
  const base: GameState = {
    id: id.trim(),
    seed: createRandomState(seed).seed,
    content,
    random: createRandomState(seed),
    phase: 'introduction',
    phaseBeforePause: null,
    players,
    playerOrder: inputs.map((input) => input.id.trim()),
    fundamentalPriceCents: config.startingPriceCents,
    currentPriceCents: config.startingPriceCents,
    totalShares,
    availableShares: 0,
    tradingImpact: config.tradingImpact,
    marketRevision: 0,
    marketOpen: false,
    rounds: [],
    usedEventIds: [],
    pendingFollowUpEventIds: [],
    flags: {},
    trades: [],
    processedOrderIds: {},
    chart: [{ id: 'start', at: now, priceCents: config.startingPriceCents, kind: 'start' }],
    finalResults: null,
    createdAt: now,
    updatedAt: now,
  };
  const next = selectNextRound(base);
  return {
    ...base,
    random: next.random,
    pendingFollowUpEventIds: next.pendingFollowUpEventIds,
    rounds: [next.round],
    usedEventIds: [next.round.eventId],
  };
}

export function finishIntroduction(state: GameState, now = Date.now()): GameState {
  if (state.phase !== 'introduction') throw new DomainError('INVALID_PHASE', 'Die Einführung ist nicht aktiv.');
  return { ...state, phase: 'decision', marketOpen: false, updatedAt: now };
}

export function currentRound(state: GameState): GameRound {
  const round = state.rounds[state.rounds.length - 1];
  if (round === undefined) throw new DomainError('NO_CURRENT_ROUND', 'Es gibt keine aktuelle Runde.');
  return round;
}

export function assertShareInvariant(state: GameState): true {
  const heldShares = Object.values(state.players).reduce((sum, player) => sum + player.shares, 0);
  if (heldShares + state.availableShares !== state.totalShares) {
    throw new DomainError('SHARE_INVARIANT', `Aktien-Invariante verletzt: ${heldShares} + ${state.availableShares} != ${state.totalShares}.`);
  }
  if (Object.values(state.players).some((player) => player.shares < 0 || player.cashCents < 0)) {
    throw new DomainError('NEGATIVE_BALANCE', 'Ein Depot enthält einen negativen Bestand.');
  }
  return true;
}

export function getOrderQuote(state: GameState, request: Pick<OrderRequest, 'playerId' | 'side' | 'quantity'>): OrderQuote {
  const player = state.players[request.playerId];
  if (player === undefined) throw new DomainError('PLAYER_NOT_FOUND', 'Der Spieler wurde nicht gefunden.');
  if (request.side === 'sell' && request.quantity > player.shares) throw new DomainError('INSUFFICIENT_PLAYER_SHARES', 'Der Spieler besitzt nicht genügend Aktien.');
  const quote = quoteOrder(request.side, request.quantity, state.fundamentalPriceCents, state.totalShares, state.availableShares, state.tradingImpact);
  if (request.side === 'buy' && quote.totalCents > player.cashCents) throw new DomainError('INSUFFICIENT_CASH', 'Das Bargeld reicht für diese Order nicht aus.');
  return quote;
}

export function maximumPlayerBuyQuantity(state: GameState, playerId: string): number {
  const player = state.players[playerId];
  if (player === undefined) throw new DomainError('PLAYER_NOT_FOUND', 'Der Spieler wurde nicht gefunden.');
  return maximumBuyQuantity(player.cashCents, state.fundamentalPriceCents, state.totalShares, state.availableShares, state.tradingImpact);
}

export function processOrder(state: GameState, request: OrderRequest, now = Date.now()): ProcessOrderResult {
  const existingIndex = state.processedOrderIds[request.id];
  if (existingIndex !== undefined) {
    const existing = state.trades[existingIndex];
    if (existing === undefined) throw new DomainError('CORRUPT_ORDER_INDEX', 'Der gespeicherte Orderindex ist ungültig.');
    return { state, trade: existing, duplicate: true };
  }
  if (request.id.trim().length === 0) throw new DomainError('INVALID_ORDER_ID', 'Die Order-ID darf nicht leer sein.');
  if (state.phase === 'paused') throw new DomainError('GAME_PAUSED', 'Während der Pause ist der Handel gesperrt.');
  if (!state.marketOpen || state.phase !== 'result') throw new DomainError('MARKET_CLOSED', 'Handeln ist nur im zehnsekündigen Handelsfenster nach einem Ergebnis möglich.');
  if (request.expectedMarketRevision !== undefined && request.expectedMarketRevision !== state.marketRevision) {
    throw new DomainError('STALE_ORDER', 'Der Markt hat sich seit der Bestätigung verändert.');
  }
  const player = state.players[request.playerId];
  if (player === undefined) throw new DomainError('PLAYER_NOT_FOUND', 'Der Spieler wurde nicht gefunden.');
  const quote = getOrderQuote(state, request);
  if (request.side === 'buy' && request.maxTotalCents !== undefined && quote.totalCents > request.maxTotalCents) {
    throw new DomainError('PRICE_MOVED', 'Der Kaufpreis liegt über der bestätigten Limite.');
  }
  if (request.side === 'sell' && request.minTotalCents !== undefined && quote.totalCents < request.minTotalCents) {
    throw new DomainError('PRICE_MOVED', 'Der Verkaufserlös liegt unter der bestätigten Limite.');
  }
  const shares = request.side === 'buy' ? player.shares + request.quantity : player.shares - request.quantity;
  const cashCents = request.side === 'buy' ? player.cashCents - quote.totalCents : player.cashCents + quote.totalCents;
  const updatedPlayer: PlayerState = {
    ...player,
    shares,
    cashCents,
    tradingVolumeCents: player.tradingVolumeCents + quote.totalCents,
    boughtShares: player.boughtShares + (request.side === 'buy' ? request.quantity : 0),
    soldShares: player.soldShares + (request.side === 'sell' ? request.quantity : 0),
    tradeCount: player.tradeCount + 1,
    peakShares: Math.max(player.peakShares, shares),
    lowestShares: Math.min(player.lowestShares, shares),
    bestSalePriceCents: request.side === 'sell' ? Math.max(player.bestSalePriceCents ?? 0, quote.averagePriceCents) : player.bestSalePriceCents,
  };
  const marketRevision = state.marketRevision + 1;
  const trade: TradeRecord = {
    id: request.id,
    playerId: request.playerId,
    side: request.side,
    quantity: request.quantity,
    totalCents: quote.totalCents,
    averagePriceCents: quote.averagePriceCents,
    priceBeforeCents: quote.priceBeforeCents,
    priceAfterCents: quote.priceAfterCents,
    marketRevision,
    executedAt: now,
  };
  const next: GameState = {
    ...state,
    players: { ...state.players, [player.id]: updatedPlayer },
    availableShares: state.availableShares + (request.side === 'buy' ? -request.quantity : request.quantity),
    currentPriceCents: quote.priceAfterCents,
    marketRevision,
    trades: [...state.trades, trade],
    processedOrderIds: { ...state.processedOrderIds, [request.id]: state.trades.length },
    chart: [...state.chart, { id: `trade-${request.id}`, at: now, priceCents: quote.priceAfterCents, kind: request.side }],
    updatedAt: now,
  };
  assertShareInvariant(next);
  return { state: next, trade, duplicate: false };
}

function activeVoterIds(state: GameState): readonly string[] {
  return state.playerOrder.filter((id) => state.players[id]?.suspendedFromVoting === false);
}

function updateCurrentRound(state: GameState, round: GameRound): readonly GameRound[] {
  return state.rounds.map((current) => current.number === round.number ? round : current);
}

export function castVote(state: GameState, playerId: string, optionId: string, now = Date.now()): GameState {
  if (state.phase !== 'decision') throw new DomainError('INVALID_PHASE', 'Abstimmen ist nur in der Entscheidungsphase möglich.');
  const player = state.players[playerId];
  if (player === undefined) throw new DomainError('PLAYER_NOT_FOUND', 'Der Spieler wurde nicht gefunden.');
  if (player.suspendedFromVoting) throw new DomainError('VOTER_SUSPENDED', 'Der Spieler ist für diese Abstimmung ausgesetzt.');
  const round = currentRound(state);
  if (!round.event.options.some((option) => option.id === optionId)) throw new DomainError('OPTION_NOT_FOUND', 'Diese Handlungsoption existiert nicht.');
  const previous = round.votes[playerId];
  const vote: VoteRecord = { optionId, castAt: now, revision: (previous?.revision ?? 0) + 1 };
  const updatedRound: GameRound = { ...round, votes: { ...round.votes, [playerId]: vote } };
  const votedState: GameState = { ...state, rounds: updateCurrentRound(state, updatedRound), updatedAt: now };
  return activeVoterIds(votedState).every((id) => updatedRound.votes[id] !== undefined)
    ? closeVoting(votedState, false, now)
    : votedState;
}

export function setPlayerVotingSuspended(state: GameState, playerId: string, suspended: boolean, now = Date.now()): GameState {
  if (state.phase !== 'decision') throw new DomainError('INVALID_PHASE', 'Abwesenheiten können nur während einer Abstimmung geändert werden.');
  const player = state.players[playerId];
  if (player === undefined) throw new DomainError('PLAYER_NOT_FOUND', 'Der Spieler wurde nicht gefunden.');
  const players = { ...state.players, [playerId]: { ...player, suspendedFromVoting: suspended } };
  const next = { ...state, players, updatedAt: now };
  const active = activeVoterIds(next);
  if (active.length > 0 && active.every((id) => currentRound(next).votes[id] !== undefined)) return closeVoting(next, false, now);
  return next;
}

export function closeVoting(state: GameState, closedEarly = true, now = Date.now()): GameState {
  if (state.phase !== 'decision') throw new DomainError('INVALID_PHASE', 'Die Abstimmung ist nicht offen.');
  const round = currentRound(state);
  const castVotes = Object.entries(round.votes).filter(([playerId]) => state.players[playerId]?.suspendedFromVoting === false);
  if (castVotes.length === 0) throw new DomainError('NO_VOTES', 'Ohne Stimme kann die Abstimmung nicht geschlossen werden.');
  const voteCounts = Object.fromEntries(round.event.options.map((option) => [option.id, 0]));
  for (const [, vote] of castVotes) voteCounts[vote.optionId] = (voteCounts[vote.optionId] ?? 0) + 1;
  const highest = Math.max(...Object.values(voteCounts));
  const tiedOptionIds = round.event.options.filter((option) => voteCounts[option.id] === highest).map((option) => option.id);
  let random = state.random;
  let winningOptionId = tiedOptionIds[0];
  let tieBreakDraw: number | null = null;
  if (tiedOptionIds.length > 1) {
    const tie = randomIndex(random, tiedOptionIds.length);
    winningOptionId = tiedOptionIds[tie.index];
    tieBreakDraw = tie.draw;
    random = tie.random;
  }
  if (winningOptionId === undefined) throw new DomainError('NO_WINNER', 'Es konnte keine Gewinneroption bestimmt werden.');
  const winningOption = round.event.options.find((option) => option.id === winningOptionId);
  if (winningOption === undefined) throw new DomainError('OPTION_NOT_FOUND', 'Die Gewinneroption fehlt.');
  const result = chooseWeightedConsequence(winningOption.consequences, random);
  random = result.random;

  const fundamentalBeforeCents = state.fundamentalPriceCents;
  const fundamentalAfterCents = Math.max(1, Math.round(fundamentalBeforeCents * (1 + result.consequence.priceChangePercent / 100)));
  const priceBeforeCents = state.currentPriceCents;
  const priceAfterCents = marketPriceCents(fundamentalAfterCents, state.totalShares, state.availableShares, state.tradingImpact);
  const abstainingPlayerIds = state.playerOrder.filter((id) => round.votes[id] === undefined || state.players[id]?.suspendedFromVoting === true);
  const resolvedRound: GameRound = {
    ...round,
    resolution: {
      winningOptionId,
      consequenceId: result.consequence.id,
      voteCounts,
      abstainingPlayerIds,
      tiedOptionIds,
      tieBreakDraw,
      consequenceDraw: result.draw,
      priceBeforeCents,
      priceAfterCents,
      fundamentalBeforeCents,
      fundamentalAfterCents,
      closedAt: now,
      closedEarly,
    },
  };
  const pendingFollowUpEventIds = [
    ...state.pendingFollowUpEventIds,
    ...(result.consequence.followUpEventIds ?? []),
  ].filter((id, index, all) => !state.usedEventIds.includes(id) && all.indexOf(id) === index);
  let next: GameState = {
    ...state,
    random,
    phase: 'result',
    fundamentalPriceCents: fundamentalAfterCents,
    currentPriceCents: priceAfterCents,
    marketRevision: state.marketRevision + 1,
    marketOpen: true,
    rounds: updateCurrentRound(state, resolvedRound),
    flags: { ...state.flags, ...(result.consequence.setFlags ?? {}) },
    pendingFollowUpEventIds,
    chart: [...state.chart, { id: `decision-${round.number}`, at: now, priceCents: priceAfterCents, kind: 'decision', roundNumber: round.number }],
    updatedAt: now,
  };
  assertShareInvariant(next);
  return next;
}

export function advanceToNextRound(state: GameState, now = Date.now()): GameState {
  if (state.phase !== 'result') throw new DomainError('INVALID_PHASE', 'Die nächste Runde kann nur nach einem Resultat beginnen.');
  if (state.rounds.length >= gameConfig.rounds) {
    const finished = { ...state, phase: 'finished' as const, marketOpen: false, finalResults: calculateFinalResults(state, now), updatedAt: now };
    assertShareInvariant(finished);
    return finished;
  }
  const selected = selectNextRound(state);
  const resetPlayers = Object.fromEntries(Object.entries(state.players).map(([id, player]) => [id, { ...player, suspendedFromVoting: false }]));
  return {
    ...state,
    random: selected.random,
    phase: 'decision',
    marketOpen: false,
    players: resetPlayers,
    rounds: [...state.rounds, selected.round],
    usedEventIds: [...state.usedEventIds, selected.round.eventId],
    pendingFollowUpEventIds: selected.pendingFollowUpEventIds,
    updatedAt: now,
  };
}

export function pauseGame(state: GameState, now = Date.now()): GameState {
  if (state.phase === 'paused' || state.phase === 'finished') return state;
  return { ...state, phaseBeforePause: state.phase, phase: 'paused', updatedAt: now };
}

export function resumeGame(state: GameState, now = Date.now()): GameState {
  if (state.phase !== 'paused' || state.phaseBeforePause === null) throw new DomainError('INVALID_PHASE', 'Das Spiel ist nicht pausiert.');
  const phase: GamePhase = state.phaseBeforePause;
  return { ...state, phase, phaseBeforePause: null, updatedAt: now };
}
