import { describe, expect, it } from 'vitest';
import {
  advanceToNextRound,
  assertShareInvariant,
  castVote,
  createInitialGameState,
  finishIntroduction,
  processOrder,
  type GameState,
} from '../../src/domain';

function play(seed: number, playerCount: number): GameState {
  const players = Array.from({ length: playerCount }, (_, index) => ({ id: `p${index}`, name: `Spieler ${index}` }));
  let state = finishIntroduction(createInitialGameState(`SIM-${seed}`, players, seed, seed), seed + 1);
  while (state.phase !== 'finished') {
    const round = state.rounds[state.rounds.length - 1];
    if (round === undefined) throw new Error('Keine Runde.');
    for (let index = 0; index < state.playerOrder.length; index += 1) {
      const playerId = state.playerOrder[index];
      const option = round.event.options[(seed + index + round.number) % round.event.options.length];
      if (playerId === undefined || option === undefined) throw new Error('Simulationsdaten fehlen.');
      state = castVote(state, playerId, option.id, seed + round.number);
    }
    // Erst nach dem Ergebnis ist das zehnsekündige Handelsfenster geöffnet.
    const sellerId = state.playerOrder[state.rounds.length % playerCount];
    const seller = sellerId === undefined ? undefined : state.players[sellerId];
    if (sellerId !== undefined && seller !== undefined && seller.shares > 0) {
      const quantity = Math.min(seller.shares, (seed + state.rounds.length * 17) % 31 + 1);
      state = processOrder(state, {
        id: `s-${seed}-${state.rounds.length}`,
        playerId: sellerId,
        side: 'sell',
        quantity,
        expectedMarketRevision: state.marketRevision,
        submittedAt: seed,
      }, seed).state;
    }
    if (state.availableShares > 0) {
      const buyerId = state.playerOrder[(state.rounds.length + 1) % playerCount];
      const buyer = buyerId === undefined ? undefined : state.players[buyerId];
      if (buyerId !== undefined && buyer !== undefined && buyer.cashCents > 0) {
        // Derselbe Spieler hat oft kein Geld; dieser Pfad bleibt absichtlich vorsichtig.
        const quantity = 1;
        try {
          state = processOrder(state, {
            id: `b-${seed}-${state.rounds.length}`,
            playerId: buyerId,
            side: 'buy',
            quantity,
            expectedMarketRevision: state.marketRevision,
            submittedAt: seed,
          }, seed).state;
        } catch {
          // Nicht finanzierbar ist ein gültiges Marktergebnis.
        }
      }
    }
    assertShareInvariant(state);
    if (state.phase === 'result') state = advanceToNextRound(state, seed + round.number + 1);
  }
  return state;
}

describe('viele vollständige Spiele', () => {
  it('erreichen ohne Sackgasse genau zehn Runden', () => {
    for (let seed = 1; seed <= 200; seed += 1) {
      const state = play(seed, 2 + (seed % 19));
      expect(state.phase).toBe('finished');
      expect(state.rounds).toHaveLength(10);
      expect(new Set(state.usedEventIds).size).toBe(10);
      expect(state.finalResults?.rankings).toHaveLength(2 + (seed % 19));
      expect(assertShareInvariant(state)).toBe(true);
    }
  });

  it('ist für denselben Seed vollständig reproduzierbar', () => {
    const left = play(7331, 8);
    const right = play(7331, 8);
    expect(left.rounds).toEqual(right.rounds);
    expect(left.trades).toEqual(right.trades);
    expect(left.finalResults).toEqual(right.finalResults);
    expect(left.random).toEqual(right.random);
  });
});
