export type JsonPrimitive = string | number | boolean | null;
export type JsonValue = JsonPrimitive | JsonObject | JsonValue[];
export interface JsonObject {
  [key: string]: JsonValue | undefined;
}

export type GameStatus = 'lobby' | 'introduction' | 'playing' | 'finished' | 'paused';

export interface PublicPlayer {
  id: string;
  displayName: string;
  connected: boolean;
  joinedAt: number;
  active: boolean;
}

export interface PublicGameState extends JsonObject {
  gameId: string;
  status: GameStatus;
  phase: string;
  round: number;
  roundCount: number;
  revision: number;
  tradeOpen: boolean;
  playerCount: number;
  votedCount: number;
  priceRappen: number;
  referencePriceRappen: number;
  availableShares: number;
  totalShares: number;
  updatedAt: number;
  /** App-specific public projection; never put private votes or portfolios here. */
  projection?: JsonObject;
}

export interface PrivatePortfolio extends JsonObject {
  playerId: string;
  cashRappen: number;
  shares: number;
  tradingVolumeRappen: number;
  updatedAt: number;
}

export interface PrivateVote extends JsonObject {
  optionId: string;
  updatedAt: number;
}

export interface GameMeta {
  hostUid: string;
  createdAt: number;
  schemaVersion: number;
}

export interface HostLease {
  ownerUid: string;
  token: string;
  epoch: number;
  expiresAt: number;
}

export type RequestKind = 'join' | 'buy' | 'sell' | 'vote' | 'reassign';
export type RequestStatus = 'pending' | 'accepted' | 'rejected';

interface RequestBase<TType extends RequestKind, TPayload extends JsonObject> {
  id: string;
  type: TType;
  playerUid: string;
  playerId: string;
  createdAt: number;
  expiresAt: number;
  baseRevision: number;
  clientSequence: number;
  status: RequestStatus;
  payload: TPayload;
  processedAt?: number;
  rejectionCode?: string;
}

export interface JoinPayload extends JsonObject {
  displayName: string;
}

export interface TradePayload extends JsonObject {
  quantity: number;
}

export interface VotePayload extends JsonObject {
  round: number;
  optionId: string;
}

export interface ReassignPayload extends JsonObject {
  targetPlayerId: string;
  recoveryCode: string;
}

export type JoinRequest = RequestBase<'join', JoinPayload>;
export type BuyRequest = RequestBase<'buy', TradePayload>;
export type SellRequest = RequestBase<'sell', TradePayload>;
export type VoteRequest = RequestBase<'vote', VotePayload>;
export type ReassignRequest = RequestBase<'reassign', ReassignPayload>;
export type PlayerRequest = JoinRequest | BuyRequest | SellRequest | VoteRequest | ReassignRequest;

export type NewPlayerRequest =
  | { type: 'join'; playerId?: string; baseRevision: number; payload: JoinPayload }
  | { type: 'buy'; playerId: string; baseRevision: number; payload: TradePayload }
  | { type: 'sell'; playerId: string; baseRevision: number; payload: TradePayload }
  | { type: 'vote'; playerId: string; baseRevision: number; payload: VotePayload }
  | { type: 'reassign'; playerId?: string; baseRevision: number; payload: ReassignPayload };

export interface PresenceState {
  authUid: string;
  connected: boolean;
  lastChanged: number;
}

export interface InitialGameData<TPublic extends PublicGameState = PublicGameState> {
  public: TPublic;
  hostPrivate?: JsonObject;
}

export type HostPatch = Record<string, JsonValue>;

export interface RequestDecision {
  accepted: boolean;
  rejectionCode?: string;
  patch?: HostPatch;
  /** Revision against which an accepted state-changing decision was calculated. */
  expectedRevision?: number;
  /** Runs only after Firebase has committed the decision atomically. */
  afterCommit?: () => void;
}

export interface HostSnapshot<
  TPublic extends PublicGameState = PublicGameState,
  TGameState extends JsonObject = JsonObject,
> {
  public: TPublic;
  gameState: TGameState | null;
  portfolios: Record<string, PrivatePortfolio>;
  lease: HostLease | null;
}

export interface HostStateCommit<TPublic extends PublicGameState = PublicGameState> {
  lease: HostLease;
  expectedRevision?: number;
  publicPatch?: Partial<TPublic>;
  gameState?: JsonObject;
  portfolios?: Record<string, PrivatePortfolio | null>;
}

export interface Unsubscribe {
  (): void;
}
