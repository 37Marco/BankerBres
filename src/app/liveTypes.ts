import type { JsonObject, JsonValue, PublicGameState, PublicPlayer } from '../firebase';

export interface LiveEventOption extends JsonObject {
  id: string;
  label: string;
  description: string;
}

export interface LiveEvent extends JsonObject {
  id: string;
  title: string;
  description: string;
  options: LiveEventOption[];
}

export interface LiveChartPoint extends JsonObject {
  id: string;
  at: number;
  priceRappen: number;
  kind: 'start' | 'buy' | 'sell' | 'decision';
  roundNumber?: number;
}

export interface LiveTrade extends JsonObject {
  id: string;
  side: 'buy' | 'sell';
  quantity: number;
  averagePriceRappen: number;
  executedAt: number;
}

export interface LiveVoteResult extends JsonObject {
  id: string;
  label: string;
  votes: number;
}

export interface LiveRoundResult extends JsonObject {
  round: number;
  eventTitle: string;
  winningOption: string;
  consequence: string;
  priceBeforeRappen: number;
  priceAfterRappen: number;
  voteDistribution: LiveVoteResult[];
}

export interface LiveRankingEntry extends JsonObject {
  rank: number;
  playerId: string;
  playerName: string;
  wealthRappen: number;
  profitRappen: number;
  profitPercent: number;
  cashRappen: number;
  shares: number;
}

export interface LiveAward extends JsonObject {
  id: string;
  title: string;
  playerName: string;
  detail: string;
}

export interface LiveResults extends JsonObject {
  rankings: LiveRankingEntry[];
  awards: LiveAward[];
  finalCompanyValueRappen: number;
}

export interface LivePublicState extends PublicGameState {
  players: Record<string, PublicPlayer & JsonObject>;
  currentEvent: LiveEvent | null;
  chart: LiveChartPoint[];
  transactions: LiveTrade[];
  roundResult: LiveRoundResult | null;
  results: LiveResults | null;
  transitionAt: number | null;
  message: string | null;
}

export interface HostPrivateSnapshot extends JsonObject {
  gameState: JsonValue;
}
