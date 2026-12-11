import type { FinalResults, GameAwards, GameState, PlayerId, PlayerState, RankingEntry } from './types';

export function playerWealthCents(player: PlayerState, currentPriceCents: number): number {
  return player.cashCents + player.shares * currentPriceCents;
}

function orderPlayers(state: GameState, compare: (left: PlayerState, right: PlayerState) => number): readonly PlayerState[] {
  return state.playerOrder
    .map((id) => state.players[id])
    .filter((player): player is PlayerState => player !== undefined)
    .sort((left, right) => compare(left, right) || left.name.localeCompare(right.name, 'de-CH') || left.id.localeCompare(right.id));
}

export function calculateRankings(state: GameState): readonly RankingEntry[] {
  const ordered = orderPlayers(state, (left, right) => playerWealthCents(right, state.currentPriceCents) - playerWealthCents(left, state.currentPriceCents));
  let lastWealth: number | null = null;
  let lastRank = 0;
  return ordered.map((player, index) => {
    const wealthCents = playerWealthCents(player, state.currentPriceCents);
    if (wealthCents !== lastWealth) lastRank = index + 1;
    lastWealth = wealthCents;
    const profitCents = wealthCents - player.initialWealthCents;
    return {
      rank: lastRank,
      playerId: player.id,
      playerName: player.name,
      wealthCents,
      profitCents,
      profitPercent: player.initialWealthCents === 0 ? 0 : (profitCents / player.initialWealthCents) * 100,
      cashCents: player.cashCents,
      shares: player.shares,
    };
  });
}

function firstId(players: readonly PlayerState[]): PlayerId {
  const id = players[0]?.id;
  if (id === undefined) throw new Error('Für Auszeichnungen ist mindestens ein Spieler erforderlich.');
  return id;
}

export function calculateAwards(state: GameState, rankings: readonly RankingEntry[] = calculateRankings(state)): GameAwards {
  const players = orderPlayers(state, () => 0);
  const top = rankings[0]?.playerId ?? firstId(players);
  const biggestLoss = [...rankings].sort((left, right) => left.profitCents - right.profitCents || left.playerName.localeCompare(right.playerName, 'de-CH'))[0]?.playerId ?? top;
  const diamondHands = firstId(orderPlayers(state, (left, right) => left.soldShares - right.soldShares || left.tradeCount - right.tradeCount || right.shares - left.shares));
  const biggestShareholder = firstId(orderPlayers(state, (left, right) => right.shares - left.shares || right.peakShares - left.peakShares));
  const highestTradingVolume = firstId(orderPlayers(state, (left, right) => right.tradingVolumeCents - left.tradingVolumeCents || right.tradeCount - left.tradeCount));
  const bestSellingTiming = firstId(orderPlayers(state, (left, right) => (right.bestSalePriceCents ?? -1) - (left.bestSalePriceCents ?? -1) || right.soldShares - left.soldShares));
  return { wolfOfBeerStreet: top, biggestLoss, diamondHands, biggestShareholder, highestTradingVolume, bestSellingTiming };
}

export function calculateFinalResults(state: GameState, calculatedAt: number): FinalResults {
  const rankings = calculateRankings(state);
  return {
    rankings,
    awards: calculateAwards(state, rankings),
    finalCompanyValueCents: state.currentPriceCents * state.totalShares,
    calculatedAt,
  };
}
