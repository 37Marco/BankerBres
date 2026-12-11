export type MoneyCents = number;
export type PlayerId = string;
export type EventId = string;
export type OptionId = string;

export interface PlayerInput {
  readonly id: PlayerId;
  readonly name: string;
}

export interface PlayerState extends PlayerInput {
  readonly cashCents: MoneyCents;
  readonly shares: number;
  readonly initialWealthCents: MoneyCents;
  readonly tradingVolumeCents: MoneyCents;
  readonly boughtShares: number;
  readonly soldShares: number;
  readonly tradeCount: number;
  readonly peakShares: number;
  readonly lowestShares: number;
  readonly bestSalePriceCents: MoneyCents | null;
  readonly suspendedFromVoting: boolean;
}

export type FlagValue = boolean | number | string;

export interface FlagRequirement {
  readonly flag: string;
  readonly equals?: FlagValue;
  readonly notEquals?: FlagValue;
}

export interface EventConsequence {
  readonly id: string;
  readonly probability: number;
  readonly headline: string;
  readonly description: string;
  readonly priceChangePercent: number;
  readonly setFlags?: Readonly<Record<string, FlagValue>>;
  readonly followUpEventIds?: readonly EventId[];
}

export interface EventOption {
  readonly id: OptionId;
  readonly label: string;
  readonly description: string;
  readonly consequences: readonly EventConsequence[];
}

export interface GameEvent {
  readonly id: EventId;
  readonly title: string;
  readonly description: string;
  readonly options: readonly EventOption[];
  readonly prerequisites?: readonly FlagRequirement[];
  readonly excludes?: readonly FlagRequirement[];
  readonly finalOnly?: boolean;
  readonly playerPlaceholders?: boolean;
}

export interface GameBrandContent {
  readonly industry?: string;
  readonly beerName: string;
  readonly breweryName: string;
  readonly ticker: string;
  readonly origin: string;
  readonly description: string;
  readonly history: string;
  readonly logoUrl?: string;
  readonly productImageUrl?: string;
}

export interface GameIntroSlideContent {
  readonly id: string;
  readonly eyebrow: string;
  readonly title: string;
  readonly text: string;
  readonly kind?: 'story' | 'tutorial';
}

export interface GameContent {
  readonly brand: GameBrandContent;
  readonly introSlides: readonly GameIntroSlideContent[];
  readonly events: readonly GameEvent[];
}

export interface EventPlaceholders {
  readonly playerName: string;
  readonly otherPlayerName: string;
}

export interface ResolvedEventConsequence extends Omit<EventConsequence, 'headline' | 'description'> {
  readonly headline: string;
  readonly description: string;
}

export interface ResolvedEventOption extends Omit<EventOption, 'label' | 'description' | 'consequences'> {
  readonly label: string;
  readonly description: string;
  readonly consequences: readonly ResolvedEventConsequence[];
}

export interface ResolvedGameEvent extends Omit<GameEvent, 'title' | 'description' | 'options'> {
  readonly title: string;
  readonly description: string;
  readonly options: readonly ResolvedEventOption[];
}

export interface VoteRecord {
  readonly optionId: OptionId;
  readonly castAt: number;
  readonly revision: number;
}

export interface RoundResolution {
  readonly winningOptionId: OptionId;
  readonly consequenceId: string;
  readonly voteCounts: Readonly<Record<OptionId, number>>;
  readonly abstainingPlayerIds: readonly PlayerId[];
  readonly tiedOptionIds: readonly OptionId[];
  readonly tieBreakDraw: number | null;
  readonly consequenceDraw: number;
  readonly priceBeforeCents: MoneyCents;
  readonly priceAfterCents: MoneyCents;
  readonly fundamentalBeforeCents: MoneyCents;
  readonly fundamentalAfterCents: MoneyCents;
  readonly closedAt: number;
  readonly closedEarly: boolean;
}

export interface GameRound {
  readonly number: number;
  readonly eventId: EventId;
  readonly event: ResolvedGameEvent;
  readonly placeholders: EventPlaceholders;
  readonly votes: Readonly<Record<PlayerId, VoteRecord>>;
  readonly resolution: RoundResolution | null;
}

export type GamePhase = 'introduction' | 'decision' | 'result' | 'finished' | 'paused';

export interface RandomState {
  readonly seed: number;
  readonly state: number;
  readonly draws: number;
}

export interface PricePoint {
  readonly id: string;
  readonly at: number;
  readonly priceCents: MoneyCents;
  readonly kind: 'start' | 'buy' | 'sell' | 'decision';
  readonly roundNumber?: number;
}

export type OrderSide = 'buy' | 'sell';

export interface OrderRequest {
  readonly id: string;
  readonly playerId: PlayerId;
  readonly side: OrderSide;
  readonly quantity: number;
  readonly expectedMarketRevision?: number;
  readonly maxTotalCents?: MoneyCents;
  readonly minTotalCents?: MoneyCents;
  readonly submittedAt: number;
}

export interface TradeRecord {
  readonly id: string;
  readonly playerId: PlayerId;
  readonly side: OrderSide;
  readonly quantity: number;
  readonly totalCents: MoneyCents;
  readonly averagePriceCents: MoneyCents;
  readonly priceBeforeCents: MoneyCents;
  readonly priceAfterCents: MoneyCents;
  readonly marketRevision: number;
  readonly executedAt: number;
}

export interface RankingEntry {
  readonly rank: number;
  readonly playerId: PlayerId;
  readonly playerName: string;
  readonly wealthCents: MoneyCents;
  readonly profitCents: MoneyCents;
  readonly profitPercent: number;
  readonly cashCents: MoneyCents;
  readonly shares: number;
}

export interface GameAwards {
  readonly wolfOfBeerStreet: PlayerId;
  readonly biggestLoss: PlayerId;
  readonly diamondHands: PlayerId;
  readonly biggestShareholder: PlayerId;
  readonly highestTradingVolume: PlayerId;
  readonly bestSellingTiming: PlayerId;
}

export interface FinalResults {
  readonly rankings: readonly RankingEntry[];
  readonly awards: GameAwards;
  readonly finalCompanyValueCents: MoneyCents;
  readonly calculatedAt: number;
}

export interface GameState {
  readonly id: string;
  readonly seed: number;
  readonly content?: GameContent;
  readonly random: RandomState;
  readonly phase: GamePhase;
  readonly phaseBeforePause: Exclude<GamePhase, 'paused'> | null;
  readonly players: Readonly<Record<PlayerId, PlayerState>>;
  readonly playerOrder: readonly PlayerId[];
  readonly fundamentalPriceCents: MoneyCents;
  readonly currentPriceCents: MoneyCents;
  readonly totalShares: number;
  readonly availableShares: number;
  readonly tradingImpact: number;
  readonly marketRevision: number;
  readonly marketOpen: boolean;
  readonly rounds: readonly GameRound[];
  readonly usedEventIds: readonly EventId[];
  readonly pendingFollowUpEventIds: readonly EventId[];
  readonly flags: Readonly<Record<string, FlagValue>>;
  readonly trades: readonly TradeRecord[];
  readonly processedOrderIds: Readonly<Record<string, number>>;
  readonly chart: readonly PricePoint[];
  readonly finalResults: FinalResults | null;
  readonly createdAt: number;
  readonly updatedAt: number;
}

export interface OrderQuote {
  readonly side: OrderSide;
  readonly quantity: number;
  readonly totalCents: MoneyCents;
  readonly averagePriceCents: MoneyCents;
  readonly priceBeforeCents: MoneyCents;
  readonly priceAfterCents: MoneyCents;
}

export class DomainError extends Error {
  public readonly code: string;

  public constructor(code: string, message: string) {
    super(message);
    this.name = 'DomainError';
    this.code = code;
  }
}
