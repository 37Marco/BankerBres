import type { ReactNode } from 'react';

export type ConnectionState = 'online' | 'connecting' | 'offline';
export type MarketDirection = 'up' | 'down' | 'flat';
export type TradeSide = 'buy' | 'sell';

export interface BrandInfo {
  appName?: string;
  beerName: string;
  breweryName: string;
  ticker: string;
  logoUrl?: string;
  productImageUrl?: string;
  accentColor?: string;
}

export interface PlayerSummary {
  id: string;
  name: string;
  isConnected: boolean;
  isReady?: boolean;
  isCurrentPlayer?: boolean;
}

export interface ChartPoint {
  id: string;
  timestamp: number;
  price: number;
  label?: string;
  kind?: 'trade' | 'decision' | 'start';
}

export interface EventOptionView {
  id: string;
  title: string;
  description?: string;
  selected?: boolean;
  voteCount?: number;
  votePercent?: number;
  disabled?: boolean;
}

export interface EventView {
  id: string;
  eyebrow?: string;
  title: string;
  description: string;
  options: EventOptionView[];
}

export interface TradeFeedItem {
  id: string;
  side: TradeSide;
  quantity: number;
  price: number;
  timeLabel: string;
}

export interface MarketSnapshot {
  price: number;
  changeAmount: number;
  changePercent: number;
  marketValue: number;
  availableShares: number;
  totalShares?: number;
  isOpen: boolean;
}

export interface PlayerPortfolio {
  playerName: string;
  cash: number;
  shares: number;
  wealth: number;
  profitAmount: number;
  profitPercent: number;
}

export interface QuoteView {
  side: TradeSide;
  quantity: number;
  maxQuantity: number;
  averagePrice: number;
  total: number;
  projectedPrice: number;
  isStale?: boolean;
  message?: string;
}

export interface RoundResultViewModel {
  round: number;
  totalRounds: number;
  eventTitle: string;
  winningOption: string;
  consequence: string;
  priceBefore: number;
  priceAfter: number;
  changePercent: number;
  voteDistribution: Array<{ id: string; label: string; votes: number; percent: number }>;
}

export interface RankingEntry {
  id: string;
  rank: number;
  name: string;
  wealth: number;
  profitAmount: number;
  profitPercent: number;
  shares: number;
  cash: number;
  isCurrentPlayer?: boolean;
}

export interface AwardView {
  id: string;
  title: string;
  playerName: string;
  detail: string;
}

export interface ActionState {
  disabled?: boolean;
  busy?: boolean;
  label?: string;
}

export interface ShellProps {
  children: ReactNode;
  className?: string;
}
