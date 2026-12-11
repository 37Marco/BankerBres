export interface GameConfig {
  readonly startingPriceCents: number;
  readonly startingSharesPerPlayer: number;
  readonly rounds: number;
  readonly resultDisplayMs: number;
  readonly tradingImpact: number;
  readonly minPlayers: number;
  readonly maxPlayers: number;
  readonly introductionDurationMs: number;
  readonly staleOrderToleranceCents: number;
}

export const gameConfig: GameConfig = {
  startingPriceCents: 100_000,
  startingSharesPerPlayer: 1_000,
  rounds: 10,
  resultDisplayMs: 10_000,
  tradingImpact: 0.5,
  minPlayers: 2,
  maxPlayers: 20,
  introductionDurationMs: 48_000,
  staleOrderToleranceCents: 0,
};

export default gameConfig;
