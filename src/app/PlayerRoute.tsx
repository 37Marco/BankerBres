import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { get, onValue, ref } from 'firebase/database';
import { useNavigate, useParams } from 'react-router-dom';
import { gameConfig } from '../config/game';
import { maximumBuyQuantity, quoteOrder } from '../domain';
import {
  FirebaseGameRepository,
  getFirebaseRuntime,
  requireAnonymousUser,
  type PlayerRequest,
  type PrivatePortfolio,
  type PrivateVote,
} from '../firebase';
import { FinalResultsPage, JoinPage, MobilePlayerView } from '../pages';
import type {
  BrandInfo,
  ChartPoint,
  EventView,
  MarketSnapshot,
  PlayerPortfolio,
  QuoteView,
  TradeSide,
} from '../components/ui-types';
import type { LivePublicState } from './liveTypes';
import { brandView } from './viewModels';
import { writeStoredSession } from './session';

function brandFromPublic(state: LivePublicState | null): BrandInfo {
  const value = state?.projection?.brand;
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return brandView;
  const custom = value as Record<string, unknown>;
  if (typeof custom.beerName !== 'string' || typeof custom.breweryName !== 'string' || typeof custom.ticker !== 'string') return brandView;
  return {
    ...brandView,
    beerName: custom.beerName,
    breweryName: custom.breweryName,
    ticker: custom.ticker,
    logoUrl: typeof custom.logoUrl === 'string' && custom.logoUrl ? custom.logoUrl : brandView.logoUrl,
    productImageUrl: typeof custom.productImageUrl === 'string' && custom.productImageUrl ? custom.productImageUrl : brandView.productImageUrl,
  };
}

const requestMessages: Record<string, string> = {
  DUPLICATE_NAME: 'Dieser Anzeigename ist bereits vergeben.',
  LOBBY_FULL: 'Die Lobby ist bereits voll.',
  GAME_ALREADY_STARTED: 'Diese Partie hat bereits begonnen.',
  INVALID_NAME: 'Bitte verwende einen Namen mit 2 bis 24 Zeichen.',
  STALE_ORDER: 'Der Kurs hat sich geändert. Prüfe die aktualisierte Order und bestätige erneut.',
  INSUFFICIENT_CASH: 'Dein Bargeld reicht für diese Order nicht aus.',
  INSUFFICIENT_PLAYER_SHARES: 'Du besitzt nicht genügend Aktien.',
  INSUFFICIENT_MARKET_SHARES: 'Am Markt sind nicht genügend Aktien verfügbar.',
  MARKET_CLOSED: 'Die Börse ist geschlossen.',
  GAME_PAUSED: 'Der Host hat die Partie pausiert.',
  STALE_ROUND: 'Diese Abstimmungsrunde ist bereits beendet.',
  INVALID_RECOVERY: 'Spieler-ID oder Wiederherstellungscode stimmen nicht.',
};

function normalise(value: LivePublicState): LivePublicState {
  return {
    ...value,
    players: value.players ?? {},
    currentEvent: value.currentEvent ?? null,
    chart: value.chart ?? [],
    transactions: value.transactions ?? [],
    roundResult: value.roundResult ?? null,
    results: value.results ?? null,
    transitionAt: value.transitionAt ?? null,
    message: value.message ?? null,
  };
}

async function waitForRequest(repository: FirebaseGameRepository<LivePublicState>, gameCode: string, requestId: string): Promise<PlayerRequest> {
  return new Promise((resolve, reject) => {
    const subscription: { unsubscribe?: () => void } = {};
    let settled = false;
    const polling: { timer?: number } = {};
    const finish = (request: PlayerRequest) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeout);
      if (polling.timer !== undefined) window.clearInterval(polling.timer);
      subscription.unsubscribe?.();
      resolve(request);
    };
    const inspect = (request: PlayerRequest | null) => {
      if (request !== null && request.status !== 'pending') finish(request);
    };
    const timeout = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      if (polling.timer !== undefined) window.clearInterval(polling.timer);
      subscription.unsubscribe?.();
      reject(new Error('Der Host hat nicht rechtzeitig geantwortet. Die Anfrage verfällt automatisch.'));
    }, 50_000);
    subscription.unsubscribe = repository.subscribeRequest(gameCode, requestId, inspect);
    // Realtime Database may deliver an already accepted request synchronously
    // while subscribeRequest is still assigning the unsubscribe function.
    if (settled) {
      subscription.unsubscribe();
      return;
    }

    // A direct server read is a safety net for browsers that miss the request
    // listener update while the host and player run in background tabs.
    const poll = async () => {
      try {
        const snapshot = await get(ref(repository.database, `games/${gameCode}/requests/${requestId}`));
        inspect(snapshot.exists() ? (snapshot.val() as PlayerRequest) : null);
      } catch {
        // The live listener or the timeout remains authoritative.
      }
    };
    polling.timer = window.setInterval(() => { void poll(); }, 500);
    void poll();
  });
}

function liveMarket(state: LivePublicState): MarketSnapshot {
  const difference = state.priceRappen - gameConfig.startingPriceCents;
  return {
    price: state.priceRappen / 100,
    changeAmount: difference / 100,
    changePercent: (difference / gameConfig.startingPriceCents) * 100,
    marketValue: (state.priceRappen * state.totalShares) / 100,
    availableShares: state.availableShares,
    totalShares: state.totalShares,
    isOpen: state.tradeOpen,
  };
}

function liveChart(state: LivePublicState): ChartPoint[] {
  return state.chart.map((point) => ({
    id: point.id,
    timestamp: point.at,
    price: point.priceRappen / 100,
    kind: point.kind === 'decision' || point.kind === 'start' ? point.kind : 'trade',
    label: point.kind === 'decision' ? `Entscheid Runde ${point.roundNumber ?? ''}`.trim() : undefined,
  }));
}

function eventView(state: LivePublicState, selectedOption?: string): EventView {
  const event = state.currentEvent;
  if (event === null) {
    return { id: 'waiting', eyebrow: 'BÖRSENGANG', title: 'Der Handelsplatz wird vorbereitet.', description: 'Der Host startet in Kürze die erste Unternehmensentscheidung.', options: [] };
  }
  const result = state.roundResult;
  const totalVotes = result?.voteDistribution.reduce((sum, item) => sum + item.votes, 0) ?? 0;
  return {
    id: event.id,
    eyebrow: result === null ? `UNTERNEHMENSENTSCHEID · RUNDE ${state.round}` : `RESULTAT · RUNDE ${state.round}`,
    title: result?.winningOption ?? event.title,
    description: result?.consequence ?? event.description,
    options: event.options.slice(0, 2).map((option) => {
      const count = result?.voteDistribution.find((item) => item.id === option.id)?.votes;
      return {
        id: option.id,
        title: option.label,
        description: option.description,
        selected: selectedOption === option.id,
        voteCount: count,
        votePercent: count === undefined || totalVotes === 0 ? undefined : (count / totalVotes) * 100,
        disabled: state.phase !== 'decision',
      };
    }),
  };
}

function portfolioView(state: LivePublicState, portfolio: PrivatePortfolio, playerName: string): PlayerPortfolio {
  const initial = gameConfig.startingPriceCents * gameConfig.startingSharesPerPlayer;
  const wealth = portfolio.cashRappen + portfolio.shares * state.priceRappen;
  const profit = wealth - initial;
  return {
    playerName,
    cash: portfolio.cashRappen / 100,
    shares: portfolio.shares,
    wealth: wealth / 100,
    profitAmount: profit / 100,
    profitPercent: (profit / initial) * 100,
  };
}

function quoteView(state: LivePublicState, portfolio: PrivatePortfolio, side: TradeSide, requested: number, staleMessage?: string): QuoteView {
  const maxQuantity = side === 'sell'
    ? portfolio.shares
    : maximumBuyQuantity(portfolio.cashRappen, state.referencePriceRappen, state.totalShares, state.availableShares, gameConfig.tradingImpact);
  const quantity = Math.max(0, Math.min(maxQuantity, Math.floor(requested)));
  if (quantity === 0) {
    return {
      side,
      quantity,
      maxQuantity,
      averagePrice: state.priceRappen / 100,
      total: 0,
      projectedPrice: state.priceRappen / 100,
      isStale: staleMessage !== undefined,
      message: staleMessage ?? (maxQuantity === 0 ? side === 'buy' ? 'Für einen Kauf fehlen Bargeld oder verfügbare Aktien.' : 'Du hältst keine Aktien zum Verkaufen.' : undefined),
    };
  }
  const quote = quoteOrder(side, quantity, state.referencePriceRappen, state.totalShares, state.availableShares, gameConfig.tradingImpact);
  return {
    side,
    quantity,
    maxQuantity,
    averagePrice: quote.averagePriceCents / 100,
    total: quote.totalCents / 100,
    projectedPrice: quote.priceAfterCents / 100,
    isStale: staleMessage !== undefined,
    message: staleMessage,
  };
}

function RecoveryPanel({ busy, error, onRecover }: { busy: boolean; error?: string; onRecover: (playerId: string, code: string) => void }) {
  const [playerId, setPlayerId] = useState('');
  const [code, setCode] = useState('');
  return (
    <main className="mobile-shell recovery-page">
      <p className="section-kicker">SESSION WIEDERHERSTELLEN</p>
      <h1>Dein Depot ist noch da.</h1>
      <p>Gib die Spieler-ID und den Wiederherstellungscode ein, den du beim Beitritt erhalten hast. Alternativ kann der Host dir helfen.</p>
      <form onSubmit={(event) => { event.preventDefault(); onRecover(playerId.trim(), code.trim().toUpperCase()); }}>
        <label htmlFor="recovery-player">Spieler-ID</label>
        <input id="recovery-player" value={playerId} onChange={(event) => setPlayerId(event.target.value)} autoComplete="username" />
        <label htmlFor="recovery-code">Wiederherstellungscode</label>
        <input id="recovery-code" value={code} onChange={(event) => setCode(event.target.value.toUpperCase())} autoCapitalize="characters" />
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="primary-button" type="submit" disabled={busy || playerId.length < 3 || code.length < 6}>Depot wiederherstellen</button>
      </form>
    </main>
  );
}

export function PlayerRoute({ joinOnly = false }: { joinOnly?: boolean }) {
  const { gameCode: rawGameCode } = useParams<{ gameCode: string }>();
  const gameCode = (rawGameCode ?? '').toUpperCase();
  const navigate = useNavigate();
  const [repository, setRepository] = useState<FirebaseGameRepository<LivePublicState> | null>(null);
  const [publicState, setPublicState] = useState<LivePublicState | null>(null);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [portfolio, setPortfolio] = useState<PrivatePortfolio | null>(null);
  const [ownVote, setOwnVote] = useState<PrivateVote | null>(null);
  const [recoveryCode, setRecoveryCode] = useState<string | null>(null);
  const [connected, setConnected] = useState(true);
  const [joinBusy, setJoinBusy] = useState(false);
  const [tradeBusy, setTradeBusy] = useState(false);
  const [joinError, setJoinError] = useState<string | undefined>();
  const [requestError, setRequestError] = useState<string | undefined>();
  const [side, setSide] = useState<TradeSide>('sell');
  const [quantity, setQuantity] = useState(50);
  const repositoryRef = useRef<FirebaseGameRepository<LivePublicState> | null>(null);

  useEffect(() => {
    let cancelled = false;
    const unsubscribers: Array<() => void> = [];
    void (async () => {
      try {
        const runtime = await getFirebaseRuntime();
        const user = await requireAnonymousUser(runtime.auth);
        if (cancelled) return;
        const repo = new FirebaseGameRepository<LivePublicState>(runtime.database, runtime.auth);
        repositoryRef.current = repo;
        setRepository(repo);
        unsubscribers.push(repo.subscribePublic(gameCode, (value) => {
          if (value === null) {
            setJoinError('Diese Partie wurde nicht gefunden. Prüfe den Spielcode.');
            return;
          }
          setPublicState(normalise(value));
        }, (firebaseError) => setJoinError(firebaseError.message)));
        unsubscribers.push(repo.subscribeOwnIdentity(gameCode, (identity) => setPlayerId(identity)));
        unsubscribers.push(repo.subscribeConnection(setConnected));
        unsubscribers.push(repo.attachPresence(gameCode));
        const localId = localStorage.getItem(`bankerbres:player:${gameCode}:${user.uid}`);
        if (localId !== null) setPlayerId(localId);
      } catch (initialisationError) {
        setJoinError(initialisationError instanceof Error ? initialisationError.message : 'Firebase-Verbindung fehlgeschlagen.');
      }
    })();
    return () => { cancelled = true; unsubscribers.forEach((unsubscribe) => unsubscribe()); };
  }, [gameCode]);

  useEffect(() => {
    const repo = repository;
    if (repo === null || playerId === null) {
      setPortfolio(null);
      return;
    }
    const unsubscribePortfolio = repo.subscribeOwnPortfolio(gameCode, playerId, setPortfolio, (firebaseError) => setRequestError(firebaseError.message));
    const unsubscribeRecovery = onValue(ref(repo.database, `games/${gameCode}/private/recoveryCodes/${playerId}`), (snapshot) => {
      const record = snapshot.val() as { code?: string } | null;
      if (record?.code !== undefined) {
        setRecoveryCode(record.code);
        localStorage.setItem(`bankerbres:recovery:${gameCode}:${playerId}`, record.code);
      }
    });
    return () => { unsubscribePortfolio(); unsubscribeRecovery(); };
  }, [gameCode, playerId, repository]);

  useEffect(() => {
    const repo = repository;
    const round = publicState?.round ?? 0;
    if (repo === null || playerId === null || round < 1) {
      setOwnVote(null);
      return;
    }
    return repo.subscribeOwnVote(gameCode, round, playerId, setOwnVote);
  }, [gameCode, playerId, publicState?.round, repository]);

  useEffect(() => {
    if (playerId === null || publicState === null) return;
    const name = publicState.players[playerId]?.displayName;
    localStorage.setItem(`bankerbres:player:${gameCode}:${repository?.auth.currentUser?.uid ?? 'anonymous'}`, playerId);
    writeStoredSession({ role: 'player', gameCode, playerId, ...(name === undefined ? {} : { displayName: name }) });
    if (joinOnly && publicState.status !== 'lobby') void navigate(`/play/${gameCode}`, { replace: true });
  }, [gameCode, joinOnly, navigate, playerId, publicState, repository]);

  const submitAndWait = useCallback(async (requestId: string): Promise<PlayerRequest> => {
    const repo = repositoryRef.current;
    if (repo === null) throw new Error('Firebase ist noch nicht bereit.');
    const request = await waitForRequest(repo, gameCode, requestId);
    if (request.status === 'rejected') throw new Error(request.rejectionCode ?? 'REQUEST_REJECTED');
    return request;
  }, [gameCode]);

  const join = useCallback(async (name: string) => {
    const repo = repositoryRef.current;
    const current = publicState;
    if (repo === null || current === null) return;
    setJoinBusy(true);
    setJoinError(undefined);
    try {
      const requestId = await repo.enqueueRequest(gameCode, { type: 'join', baseRevision: current.revision, payload: { displayName: name } });
      const acceptedRequest = await submitAndWait(requestId);
      // The accepted request and identity mapping are committed atomically.
      // Applying the known identity here also makes the UI independent of a
      // delayed identity listener in a background browser tab.
      setPlayerId(acceptedRequest.playerId);
    } catch (joinFailure) {
      const code = joinFailure instanceof Error ? joinFailure.message : 'REQUEST_REJECTED';
      setJoinError(requestMessages[code] ?? code);
    } finally {
      setJoinBusy(false);
    }
  }, [gameCode, publicState, submitAndWait]);

  const recover = useCallback(async (targetPlayerId: string, code: string) => {
    const repo = repositoryRef.current;
    const current = publicState;
    if (repo === null || current === null) return;
    setJoinBusy(true);
    setJoinError(undefined);
    try {
      const requestId = await repo.enqueueRequest(gameCode, { type: 'reassign', baseRevision: current.revision, payload: { targetPlayerId, recoveryCode: code } });
      await submitAndWait(requestId);
    } catch (failure) {
      const codeValue = failure instanceof Error ? failure.message : 'INVALID_RECOVERY';
      setJoinError(requestMessages[codeValue] ?? codeValue);
    } finally {
      setJoinBusy(false);
    }
  }, [gameCode, publicState, submitAndWait]);

  const confirmTrade = useCallback(async () => {
    const repo = repositoryRef.current;
    const current = publicState;
    if (repo === null || current === null || playerId === null || quantity <= 0 || !connected) return;
    setTradeBusy(true);
    setRequestError(undefined);
    try {
      const requestId = await repo.enqueueRequest(gameCode, { type: side, playerId, baseRevision: current.revision, payload: { quantity } });
      await submitAndWait(requestId);
    } catch (failure) {
      const code = failure instanceof Error ? failure.message : 'REQUEST_REJECTED';
      setRequestError(requestMessages[code] ?? code);
    } finally {
      setTradeBusy(false);
    }
  }, [connected, gameCode, playerId, publicState, quantity, side, submitAndWait]);

  const selectVote = useCallback(async (optionId: string) => {
    const repo = repositoryRef.current;
    const current = publicState;
    if (repo === null || current === null || playerId === null || !connected) return;
    setRequestError(undefined);
    try {
      const requestId = await repo.enqueueRequest(gameCode, { type: 'vote', playerId, baseRevision: current.revision, payload: { round: current.round, optionId } });
      await submitAndWait(requestId);
    } catch (failure) {
      const code = failure instanceof Error ? failure.message : 'REQUEST_REJECTED';
      setRequestError(requestMessages[code] ?? code);
    }
  }, [connected, gameCode, playerId, publicState, submitAndWait]);

  const quote = useMemo(() => {
    if (publicState === null || portfolio === null || publicState.totalShares <= 0) return null;
    try {
      return quoteView(publicState, portfolio, side, quantity, requestError === requestMessages.STALE_ORDER ? requestError : undefined);
    } catch {
      return quoteView(publicState, portfolio, side, 0, requestError);
    }
  }, [portfolio, publicState, quantity, requestError, side]);

  useEffect(() => {
    if (quote !== null && quantity > quote.maxQuantity) setQuantity(quote.maxQuantity);
  }, [quantity, quote]);

  if (repository === null || publicState === null) {
    return <main className="loading-screen" aria-live="polite"><span className="loading-screen__pulse" aria-hidden="true" /><p>{joinError ?? 'Anonymer Zugang wird vorbereitet …'}</p></main>;
  }

  const players = Object.values(publicState.players).map((player) => ({ id: player.id, name: player.displayName, isConnected: player.connected }));
  const gameBrand = brandFromPublic(publicState);
  const currentName = playerId === null ? undefined : publicState.players[playerId]?.displayName;
  if (playerId === null) {
    if (publicState.status !== 'lobby') return <RecoveryPanel busy={joinBusy} error={joinError} onRecover={(id, code) => { void recover(id, code); }} />;
    return <JoinPage brand={gameBrand} gameCode={gameCode} players={players} minPlayers={gameConfig.minPlayers} maxPlayers={gameConfig.maxPlayers} connection={connected ? 'online' : 'offline'} busy={joinBusy} error={joinError} onJoin={(name) => { void join(name); }} />;
  }

  if (publicState.status === 'lobby') {
    return (
      <>
        <JoinPage brand={gameBrand} gameCode={gameCode} players={players} minPlayers={gameConfig.minPlayers} maxPlayers={gameConfig.maxPlayers} connection={connected ? 'online' : 'offline'} joinedName={currentName ?? playerId} onJoin={() => undefined} />
        {recoveryCode !== null && <aside className="recovery-chip"><span>Wiederherstellungscode</span><strong>{recoveryCode}</strong><small>Spieler-ID: {playerId}</small></aside>}
      </>
    );
  }

  if (publicState.status === 'finished' && publicState.results !== null) {
    const ranking = publicState.results.rankings.map((entry) => ({
      id: entry.playerId,
      rank: entry.rank,
      name: entry.playerName,
      wealth: entry.wealthRappen / 100,
      profitAmount: entry.profitRappen / 100,
      profitPercent: entry.profitPercent,
      shares: entry.shares,
      cash: entry.cashRappen / 100,
      isCurrentPlayer: entry.playerId === playerId,
    }));
    return <FinalResultsPage compact brand={gameBrand} ranking={ranking} awards={publicState.results.awards} chartPoints={liveChart(publicState)} finalMarketValue={publicState.results.finalCompanyValueRappen / 100} />;
  }

  if (portfolio === null || quote === null) return <main className="loading-screen" aria-live="polite"><span className="loading-screen__pulse" aria-hidden="true" /><p>Dein Depot wird geladen …</p></main>;
  const selectedVote = ownVote?.optionId;
  return (
    <>
      {recoveryCode !== null && <aside className="recovery-chip recovery-chip--compact" title={`Spieler-ID ${playerId}`}><span>Recovery</span><strong>{recoveryCode}</strong></aside>}
      <MobilePlayerView
        brand={gameBrand}
        market={liveMarket(publicState)}
        portfolio={portfolioView(publicState, portfolio, currentName ?? playerId)}
        quote={{ ...quote, message: quote.message ?? requestError }}
        chartPoints={liveChart(publicState)}
        event={eventView(publicState, selectedVote)}
        phase={publicState.phase}
        transitionAt={publicState.transitionAt}
        round={Math.max(1, publicState.round)}
        totalRounds={publicState.roundCount}
        votesCast={publicState.votedCount}
        playerCount={publicState.playerCount}
        connection={connected ? 'online' : 'offline'}
        tradeBusy={tradeBusy}
        onTradeSideChange={(nextSide) => { setSide(nextSide); setRequestError(undefined); }}
        onQuantityChange={(nextQuantity) => { setQuantity(nextQuantity); setRequestError(undefined); }}
        onConfirmTrade={() => { void confirmTrade(); }}
        onRefreshQuote={() => setRequestError(undefined)}
        onSelectVote={(optionId) => { void selectVote(optionId); }}
        onRetryConnection={() => window.location.reload()}
      />
    </>
  );
}
