import { describe, expect, it } from 'vitest';
import { eventById, gameEvents } from '../../src/config/events';
import { defaultGameContent } from '../../src/config/content';
import {
  DomainError,
  advanceToNextRound,
  assertShareInvariant,
  calculateAwards,
  calculateRankings,
  castVote,
  closeVoting,
  createInitialGameState,
  finishIntroduction,
  getOrderQuote,
  maximumPlayerBuyQuantity,
  pauseGame,
  processOrder,
  resolveEvent,
  resumeGame,
  setPlayerVotingSuspended,
  type GameRound,
  type GameState,
  type PlayerInput,
} from '../../src/domain';

const twoPlayers: readonly PlayerInput[] = [
  { id: 'a', name: 'Anna' },
  { id: 'b', name: 'Beat' },
];

const fourPlayers: readonly PlayerInput[] = [
  ...twoPlayers,
  { id: 'c', name: 'Céline' },
  { id: 'd', name: 'Dario' },
];

function ready(players: readonly PlayerInput[] = twoPlayers, seed: string | number = 1): GameState {
  return finishIntroduction(createInitialGameState('GAME', players, seed, 1), 2);
}

function tradingReady(players: readonly PlayerInput[] = twoPlayers, seed: string | number = 1): GameState {
  let state = ready(players, seed);
  const optionId = state.rounds[0]?.event.options[0]?.id ?? '';
  for (const playerId of state.playerOrder) state = castVote(state, playerId, optionId, 3);
  return state;
}

function order(state: GameState, playerId: string, side: 'buy' | 'sell', quantity: number, id: string): GameState {
  return processOrder(state, {
    id,
    playerId,
    side,
    quantity,
    expectedMarketRevision: state.marketRevision,
    submittedAt: 10,
  }, 10).state;
}

describe('Spielinitialisierung', () => {
  it.each([2, 8, 20])('initialisiert %i Spieler und die konstante Aktienmenge', (count) => {
    const players = Array.from({ length: count }, (_, index) => ({ id: `p${index}`, name: `Person ${index}` }));
    const state = createInitialGameState('G', players, 12, 1);
    expect(state.totalShares).toBe(count * 1_000);
    expect(state.availableShares).toBe(0);
    expect(state.currentPriceCents).toBe(100_000);
    expect(Object.values(state.players).every((player) => player.shares === 1_000 && player.cashCents === 0)).toBe(true);
    expect(assertShareInvariant(state)).toBe(true);
  });

  it('weist ungültige Anzahl und doppelte Namen ab', () => {
    expect(() => createInitialGameState('G', [{ id: 'a', name: 'Solo' }], 1)).toThrowError(/2 bis 20/);
    expect(() => createInitialGameState('G', [{ id: 'a', name: 'Anna' }, { id: 'b', name: 'ANNA' }], 1)).toThrowError(/Doppelter Anzeigename/);
  });
});

describe('Orders und Aktieninvariante', () => {
  it('verkauft, kauft und aktualisiert Rappen, Kurs sowie Kennzahlen', () => {
    let state = tradingReady();
    const saleQuote = getOrderQuote(state, { playerId: 'a', side: 'sell', quantity: 400 });
    state = order(state, 'a', 'sell', 400, 'sell-a');
    expect(state.players.a?.cashCents).toBe(saleQuote.totalCents);
    expect(state.players.a?.shares).toBe(600);
    expect(state.availableShares).toBe(400);
    expect(state.currentPriceCents).toBeLessThan(100_000);
    expect(maximumPlayerBuyQuantity(state, 'a')).toBe(400);

    const cash = state.players.a?.cashCents;
    state = order(state, 'a', 'buy', 400, 'buy-a');
    expect(state.players.a?.cashCents).toBe(cash === undefined ? -1 : 0);
    expect(state.players.a?.shares).toBe(1_000);
    expect(state.availableShares).toBe(0);
    expect(state.currentPriceCents).toBe(state.fundamentalPriceCents);
    expect(assertShareInvariant(state)).toBe(true);
  });

  it('behandelt doppelte Order-IDs idempotent', () => {
    const state = tradingReady();
    const request = { id: 'same', playerId: 'a', side: 'sell' as const, quantity: 10, expectedMarketRevision: state.marketRevision, submittedAt: 1 };
    const first = processOrder(state, request, 2);
    const duplicate = processOrder(first.state, request, 3);
    expect(duplicate.duplicate).toBe(true);
    expect(duplicate.state).toBe(first.state);
    expect(duplicate.trade).toEqual(first.trade);
  });

  it('lehnt parallele veraltete, ungedeckte oder zu grosse Orders ab', () => {
    const initial = tradingReady();
    const afterFirst = order(initial, 'a', 'sell', 100, 'first');
    expect(() => processOrder(afterFirst, {
      id: 'stale', playerId: 'b', side: 'sell', quantity: 100, expectedMarketRevision: 0, submittedAt: 2,
    })).toThrowError(/Markt hat sich/);
    expect(() => processOrder(initial, {
      id: 'cash', playerId: 'a', side: 'buy', quantity: 1, submittedAt: 2,
    })).toThrowError(/Nicht genügend Aktien am Markt|Bargeld/);
    expect(() => processOrder(initial, {
      id: 'short', playerId: 'a', side: 'sell', quantity: 1_001, submittedAt: 2,
    })).toThrowError(/nicht genügend Aktien/);
  });

  it('sperrt Handel während Abstimmung und Pause und öffnet ihn beim Ergebnis', () => {
    expect(() => processOrder(ready(), { id: 'v', playerId: 'a', side: 'sell', quantity: 1, submittedAt: 3 })).toThrowError(/Handelsfenster/);
    const state = pauseGame(tradingReady(), 4);
    expect(() => processOrder(state, { id: 'p', playerId: 'a', side: 'sell', quantity: 1, submittedAt: 4 })).toThrowError(/Pause/);
    expect(resumeGame(state, 5).phase).toBe('result');
  });
});

describe('Abstimmung und Auswertung', () => {
  it('erlaubt einen Stimmwechsel und schliesst bei der letzten Stimme automatisch', () => {
    let state = ready();
    const [first, second] = state.rounds[0]?.event.options.map((option) => option.id) ?? [];
    expect(first).toBeDefined();
    expect(second).toBeDefined();
    state = castVote(state, 'a', first ?? '', 3);
    state = castVote(state, 'a', second ?? '', 4);
    expect(state.rounds[0]?.votes.a?.revision).toBe(2);
    expect(state.phase).toBe('decision');
    state = castVote(state, 'b', second ?? '', 5);
    expect(state.phase).toBe('result');
    expect(state.rounds[0]?.resolution?.winningOptionId).toBe(second);
  });

  it('speichert Gleichstandsziehung und Konsequenz dauerhaft', () => {
    let state = ready(fourPlayers, 99);
    const options = state.rounds[0]?.event.options;
    const first = options?.[0]?.id ?? '';
    const second = options?.[1]?.id ?? '';
    state = castVote(state, 'a', first, 3);
    state = castVote(state, 'b', first, 4);
    state = castVote(state, 'c', second, 5);
    state = castVote(state, 'd', second, 6);
    const resolution = state.rounds[0]?.resolution;
    expect(resolution?.tiedOptionIds).toEqual([first, second]);
    expect(resolution?.tieBreakDraw).toBeTypeOf('number');
    expect(resolution?.consequenceDraw).toBeTypeOf('number');
    expect(JSON.parse(JSON.stringify(state)).rounds[0].resolution).toEqual(resolution);
  });

  it('unterstützt frühes Schliessen und zählt fehlende Stimmen als Enthaltungen', () => {
    let state = ready(fourPlayers, 5);
    const optionId = state.rounds[0]?.event.options[0]?.id ?? '';
    expect(() => closeVoting(state, true, 3)).toThrowError(/Ohne Stimme/);
    state = castVote(state, 'a', optionId, 4);
    state = closeVoting(state, true, 5);
    expect(state.rounds[0]?.resolution?.closedEarly).toBe(true);
    expect(state.rounds[0]?.resolution?.abstainingPlayerIds).toEqual(['b', 'c', 'd']);
  });

  it('setzt abwesende Spieler aus, ohne ihr Depot zu verändern', () => {
    let state = ready();
    const shares = state.players.b?.shares;
    state = setPlayerVotingSuspended(state, 'b', true, 3);
    const optionId = state.rounds[0]?.event.options[0]?.id ?? '';
    state = castVote(state, 'a', optionId, 4);
    expect(state.phase).toBe('result');
    expect(state.players.b?.shares).toBe(shares);
    expect(state.rounds[0]?.resolution?.abstainingPlayerIds).toContain('b');
  });

  it('priorisiert ein echtes freigeschaltetes Folgeereignis', () => {
    let state = finishIntroduction(createInitialGameState('GAME', twoPlayers, 44, 1, undefined, { ...defaultGameContent, events: gameEvents }), 2);
    const source = eventById['deutschland-expansion'];
    expect(source).toBeDefined();
    const placeholders = { playerName: 'Anna', otherPlayerName: 'Beat' };
    const branchRound: GameRound = {
      number: 1,
      eventId: source?.id ?? '',
      event: resolveEvent(source!, placeholders),
      placeholders,
      votes: {},
      resolution: null,
    };
    state = { ...state, rounds: [branchRound], usedEventIds: [branchRound.eventId] };
    state = castVote(state, 'a', 'bauen', 3);
    state = castVote(state, 'b', 'bauen', 4);
    expect(state.pendingFollowUpEventIds).toContain('deutsches-werk');
    state = advanceToNextRound(state, 5);
    expect(state.rounds[1]?.eventId).toBe('deutsches-werk');
  });
});

describe('Spielende und Rangliste', () => {
  it('spielt exakt zehn eindeutige Runden und schliesst final atomar', () => {
    let state = ready(fourPlayers, 'complete-game');
    while (state.rounds.length < 10) {
      const optionId = state.rounds[state.rounds.length - 1]?.event.options[0]?.id ?? '';
      for (const playerId of state.playerOrder) state = castVote(state, playerId, optionId, 100 + state.rounds.length);
      if (state.phase === 'result') state = advanceToNextRound(state, 200 + state.rounds.length);
    }
    const finalOptionId = state.rounds[9]?.event.options[0]?.id ?? '';
    for (const playerId of state.playerOrder.slice(0, -1)) state = castVote(state, playerId, finalOptionId, 300);
    expect(state.phase).toBe('decision');
    expect(state.marketOpen).toBe(false);
    expect(state.finalResults).toBeNull();
    const lastPlayerId = state.playerOrder[state.playerOrder.length - 1];
    if (lastPlayerId === undefined) throw new Error('Letzter Spieler fehlt.');
    state = castVote(state, lastPlayerId, finalOptionId, 301);
    expect(state.rounds).toHaveLength(10);
    expect(new Set(state.rounds.map((round) => round.eventId)).size).toBe(10);
    expect(state.rounds[9]?.event.finalOnly).toBe(true);
    expect(state.phase).toBe('result');
    expect(state.marketOpen).toBe(true);
    expect(state.finalResults).toBeNull();
    expect(state.rounds[9]?.resolution).not.toBeNull();
    state = advanceToNextRound(state, 302);
    expect(state.phase).toBe('finished');
    expect(state.marketOpen).toBe(false);
    expect(state.finalResults?.rankings).toHaveLength(4);
    expect(() => processOrder(state, { id: 'late', playerId: 'a', side: 'sell', quantity: 1, submittedAt: 999 })).toThrowError(/Handelsfenster/);
  });

  it('sortiert Vermögen und vergibt nachvollziehbare Auszeichnungen', () => {
    let state = tradingReady();
    state = order(state, 'a', 'sell', 1_000, 'all-a');
    const rankings = calculateRankings(state);
    // Der Verkäufer realisiert den Durchschnitt der Kurve; der verbleibende
    // Aktionär wird zum tieferen aktuellen Grenzkurs bewertet.
    expect(rankings[0]?.playerId).toBe('a');
    expect(rankings[1]?.playerId).toBe('b');
    expect(rankings[0]?.wealthCents).toBeGreaterThan(rankings[1]?.wealthCents ?? 0);
    const awards = calculateAwards(state, rankings);
    expect(awards.wolfOfBeerStreet).toBe('a');
    expect(awards.biggestShareholder).toBe('b');
    expect(awards.highestTradingVolume).toBe('a');
    expect(awards.bestSellingTiming).toBe('a');
  });

  it('verwendet DomainError-Codes für Integrationen', () => {
    try {
      processOrder(tradingReady(), { id: 'x', playerId: 'unknown', side: 'sell', quantity: 1, submittedAt: 1 });
      throw new Error('Erwarteter Fehler blieb aus.');
    } catch (error) {
      expect(error).toBeInstanceOf(DomainError);
      expect((error as DomainError).code).toBe('PLAYER_NOT_FOUND');
    }
  });
});
