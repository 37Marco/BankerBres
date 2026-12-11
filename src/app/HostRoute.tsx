import { useCallback, useEffect, useRef, useState } from 'react';
import { get, ref, update } from 'firebase/database';
import { useParams } from 'react-router-dom';
import { gameConfig } from '../config/game';
import { defaultGameContent } from '../config/content';
import {
  castVote,
  closeVoting,
  createInitialGameState,
  currentRound,
  finishIntroduction,
  pauseGame,
  processOrder,
  resumeGame,
  setPlayerVotingSuspended,
  advanceToNextRound,
  type GameState,
  type GameContent,
} from '../domain';
import {
  FirebaseGameRepository,
  OrderedRequestProcessor,
  getFirebaseRuntime,
  requireAnonymousUser,
  type HostLease,
  type JsonObject,
  type JsonValue,
  type PlayerRequest,
  type PresenceState,
  type PrivatePortfolio,
  type PublicPlayer,
  type RequestDecision,
} from '../firebase';
import {
  DesktopHostTerminal,
  FinalResultsPage,
  HostDecisionPage,
  HostLobbyPage,
  IntroPresentationPage,
  RoundResultPage,
} from '../pages';
import { copyText, createGameCode, createJoinUrl, requestAppFullscreen } from './browser';
import { hostStateJson, initialLivePublic, projectLivePublic, projectPortfolio } from './liveProjection';
import type { LivePublicState } from './liveTypes';
import { clearStoredSession, writeStoredSession } from './session';
import { takePendingGameContent } from './gameContent';
import { playGameSound } from './sound';
import { cancelNarration, decisionNarration, resultNarration, speakNarration } from './narration';
import { upsertHostGameSummary } from './hostLibrary';
import { setBackgroundMusicDucked, setBackgroundMusicMode, startBackgroundMusic, stopBackgroundMusic, type BackgroundMusicMode } from './backgroundMusic';
import {
  brandViewForContent,
  introSlidesForContent,
  tickerItemsForContent,
  toChartView,
  toEventView,
  toFinalViews,
  toMarketView,
  toRoundResultView,
  toTradeFeed,
  votesCast,
} from './viewModels';

const jsonValue = (value: unknown): JsonValue => JSON.parse(JSON.stringify(value)) as JsonValue;

function musicModeForState(state: GameState | null): BackgroundMusicMode {
  if (state === null) return 'lobby';
  if (state.phase === 'introduction') return 'intro';
  if (state.phase === 'decision') return 'decision';
  if (state.phase === 'paused') return 'paused';
  if (state.phase === 'finished') return 'off';
  const resolution = currentRound(state).resolution;
  return resolution !== null && resolution.priceAfterCents < resolution.priceBeforeCents ? 'result-negative' : 'result-positive';
}

function normalisePublic(value: LivePublicState): LivePublicState {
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

function publicStatePatch(state: LivePublicState): Record<string, JsonValue> {
  const patch: Record<string, JsonValue> = {};
  for (const [key, value] of Object.entries(state)) {
    if (key === 'revision' || key === 'updatedAt' || value === undefined) continue;
    patch[`public/${key}`] = jsonValue(value);
  }
  return patch;
}

function allPortfolios(state: GameState): Record<string, PrivatePortfolio> {
  return Object.fromEntries(state.playerOrder.map((playerId) => [playerId, projectPortfolio(state, playerId)]));
}

function recoveryCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(bytes, (value) => alphabet[value % alphabet.length]).join('');
}

function LoadingScreen({ message }: { message: string }) {
  return <main className="loading-screen" aria-live="polite"><span className="loading-screen__pulse" aria-hidden="true" /><p>{message}</p></main>;
}

function ErrorScreen({ message, onRetry }: { message: string; onRetry: () => void }) {
  return <main className="fatal-screen" role="alert"><p>Host-Verbindung fehlgeschlagen</p><h1>{message}</h1><button type="button" onClick={onRetry}>Erneut versuchen</button></main>;
}

function withStartupTimeout<T>(promise: Promise<T>, step: string, timeoutMs = 15_000): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      reject(new Error(`${step} antwortet nicht. Prüfe die Firebase-Konfiguration, die Internetverbindung und Browser-Erweiterungen.`));
    }, timeoutMs);
    promise.then(
      (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      (reason: unknown) => {
        window.clearTimeout(timer);
        reject(reason instanceof Error ? reason : new Error(String(reason)));
      },
    );
  });
}

export function HostRoute() {
  const params = useParams<{ gameCode: string }>();
  const [routeSetup] = useState(() => ({
    createFresh: params.gameCode === 'new',
    gameCode: (params.gameCode === 'new' ? createGameCode() : (params.gameCode ?? '')).toUpperCase(),
  }));
  const gameCode = routeSetup.gameCode;
  const [repository, setRepository] = useState<FirebaseGameRepository<LivePublicState> | null>(null);
  const [lease, setLease] = useState<HostLease | null>(null);
  const [publicState, setPublicState] = useState<LivePublicState | null>(null);
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [presence, setPresence] = useState<Record<string, PresenceState>>({});
  const [connected, setConnected] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [startupMessage, setStartupMessage] = useState('Firebase wird initialisiert …');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [narrationEnabled, setNarrationEnabled] = useState(false);
  const [secondsRemaining, setSecondsRemaining] = useState(0);
  const [gameContent, setGameContent] = useState<GameContent>(() => takePendingGameContent() ?? defaultGameContent);
  const gameContentRef = useRef(gameContent);
  const repositoryRef = useRef<FirebaseGameRepository<LivePublicState> | null>(null);
  const leaseRef = useRef<HostLease | null>(null);
  const publicRef = useRef<LivePublicState | null>(null);
  const gameRef = useRef<GameState | null>(null);
  const processorRef = useRef<OrderedRequestProcessor | null>(null);
  const freshGamePromiseRef = useRef<Promise<{ lease: HostLease; publicState: LivePublicState }> | null>(null);
  const lastSoundCueRef = useRef('');
  const lastNarrationCueRef = useRef('');

  const applyLocal = useCallback((nextGame: GameState, nextPublic: LivePublicState) => {
    gameRef.current = nextGame;
    publicRef.current = nextPublic;
    setGameState(nextGame);
    setPublicState(nextPublic);
    void upsertHostGameSummary({ gameCode, name: nextGame.content?.brand.beerName ?? gameContentRef.current.brand.beerName, status: nextPublic.status, templateId: sessionStorage.getItem('bankerbres:source-template-id') ?? undefined }).catch(() => undefined);
  }, [gameCode]);

  const buildGameDecision = useCallback((next: GameState, transitionAt: number | null, votePlayerId?: string): RequestDecision => {
    const before = publicRef.current;
    if (before === null) return { accepted: false, rejectionCode: 'GAME_NOT_READY' };
    const projection = projectLivePublic(next, before.players, before.revision + 1, transitionAt ?? undefined);
    const patch = publicStatePatch(projection);
    patch['private/host/gameState'] = jsonValue(next);
    for (const playerId of next.playerOrder) patch[`private/players/${playerId}`] = jsonValue(projectPortfolio(next, playerId));
    if (votePlayerId !== undefined) {
      const vote = currentRound(next).votes[votePlayerId];
      if (vote !== undefined) patch[`private/votes/${currentRound(next).number}/${votePlayerId}`] = jsonValue({ optionId: vote.optionId, updatedAt: vote.castAt });
    }
    return {
      accepted: true,
      patch,
      afterCommit: () => applyLocal(next, projection),
    };
  }, [applyLocal]);

  const handleRequest = useCallback(async (request: PlayerRequest): Promise<RequestDecision> => {
    const repo = repositoryRef.current;
    const currentPublic = publicRef.current;
    if (repo === null || currentPublic === null) return { accepted: false, rejectionCode: 'HOST_NOT_READY' };
    try {
      if (request.type === 'join') {
        if (currentPublic.status !== 'lobby') return { accepted: false, rejectionCode: 'GAME_ALREADY_STARTED' };
        const name = request.payload.displayName.trim();
        if (name.length < 2 || name.length > 24) return { accepted: false, rejectionCode: 'INVALID_NAME' };
        const players = { ...currentPublic.players };
        if (Object.values(players).some((player) => player.displayName.toLocaleLowerCase('de-CH') === name.toLocaleLowerCase('de-CH') && player.id !== request.playerId)) {
          return { accepted: false, rejectionCode: 'DUPLICATE_NAME' };
        }
        if (Object.keys(players).length >= gameConfig.maxPlayers && players[request.playerId] === undefined) {
          return { accepted: false, rejectionCode: 'LOBBY_FULL' };
        }
        const now = Date.now();
        const player: PublicPlayer & JsonObject = { id: request.playerId, displayName: name, connected: true, joinedAt: now, active: true };
        players[request.playerId] = player;
        const nextPublic = { ...currentPublic, players, playerCount: Object.keys(players).length, revision: currentPublic.revision + 1, updatedAt: now };
        const code = recoveryCode();
        return {
          accepted: true,
          afterCommit: () => {
            publicRef.current = nextPublic;
            setPublicState(nextPublic);
          },
          patch: {
            'public/players': jsonValue(players),
            'public/playerCount': nextPublic.playerCount,
            [`private/identities/${request.playerUid}`]: request.playerId,
            [`private/players/${request.playerId}`]: jsonValue({ playerId: request.playerId, cashRappen: 0, shares: 0, tradingVolumeRappen: 0, updatedAt: now }),
            [`private/recoveryCodes/${request.playerId}`]: jsonValue({ playerId: request.playerId, authUid: request.playerUid, code, createdAt: now }),
          },
        };
      }

      if (request.type === 'reassign') {
        const target = request.payload.targetPlayerId;
        const snapshot = await get(ref(repo.database, `games/${gameCode}/private/recoveryCodes/${target}`));
        const record = snapshot.val() as { code?: string; authUid?: string } | null;
        if (record === null || record.code !== request.payload.recoveryCode.toUpperCase()) return { accepted: false, rejectionCode: 'INVALID_RECOVERY' };
        const nextCode = recoveryCode();
        const patch: Record<string, JsonValue> = {
          [`private/identities/${request.playerUid}`]: target,
          [`private/recoveryCodes/${target}`]: jsonValue({ playerId: target, authUid: request.playerUid, code: nextCode, createdAt: Date.now() }),
        };
        if (record.authUid !== undefined && record.authUid !== request.playerUid) patch[`private/identities/${record.authUid}`] = null;
        return { accepted: true, patch };
      }

      const current = gameRef.current;
      if (current === null) return { accepted: false, rejectionCode: 'GAME_NOT_STARTED' };
      if ((request.type === 'buy' || request.type === 'sell') && request.baseRevision !== currentPublic.revision) {
        return { accepted: false, rejectionCode: 'STALE_ORDER' };
      }
      if (request.type === 'buy' || request.type === 'sell') {
        const next = processOrder(current, {
          id: request.id,
          playerId: request.playerId,
          side: request.type,
          quantity: request.payload.quantity,
          expectedMarketRevision: current.marketRevision,
          submittedAt: request.createdAt,
        }).state;
        return buildGameDecision(next, currentPublic.transitionAt);
      }
      if (request.payload.round !== currentRound(current).number) return { accepted: false, rejectionCode: 'STALE_ROUND' };
      const next = castVote(current, request.playerId, request.payload.optionId);
      const transitionAt = next.phase === 'result' ? Date.now() + gameConfig.resultDisplayMs : currentPublic.transitionAt;
      return buildGameDecision(next, transitionAt, request.playerId);
    } catch (requestError) {
      const code = requestError instanceof Error && 'code' in requestError ? String((requestError as { code: unknown }).code) : 'REQUEST_REJECTED';
      return { accepted: false, rejectionCode: code };
    }
  }, [buildGameDecision, gameCode]);

  useEffect(() => {
    let cancelled = false;
    const unsubscribers: Array<() => void> = [];
    let renewTimer = 0;
    void (async () => {
      try {
        setStartupMessage('Firebase wird initialisiert …');
        const runtime = await withStartupTimeout(getFirebaseRuntime(), 'Die Firebase-Initialisierung');
        setStartupMessage('Anonyme Anmeldung wird ausgeführt …');
        await withStartupTimeout(requireAnonymousUser(runtime.auth), 'Die anonyme Firebase-Anmeldung');
        if (cancelled) return;
        const repo = new FirebaseGameRepository<LivePublicState>(runtime.database, runtime.auth);
        repositoryRef.current = repo;
        setRepository(repo);
        let activeLease: HostLease | null;
        let initialPublic: LivePublicState;
        let restoredGame: GameState | null = null;
        if (routeSetup.createFresh) {
          setStartupMessage('Spiel wird in der Realtime Database angelegt …');
          // React StrictMode runs effects twice in development. Reuse the same
          // creation promise so the cancelled first run cannot overwrite the
          // active run's lease with a second token.
          freshGamePromiseRef.current ??= (() => {
            const publicState = initialLivePublic(gameCode, Date.now(), gameContentRef.current);
            return repo.createGame(gameCode, { public: publicState, hostPrivate: { lobby: true, setup: jsonValue(gameContentRef.current) } })
              .then((lease) => ({ lease, publicState }));
          })();
          const freshGame = await withStartupTimeout(
            freshGamePromiseRef.current,
            'Das Anlegen des Spiels in der Realtime Database',
          );
          initialPublic = freshGame.publicState;
          activeLease = freshGame.lease;
          await upsertHostGameSummary({ gameCode, name: gameContentRef.current.brand.beerName, status: 'lobby', templateId: sessionStorage.getItem('bankerbres:source-template-id') ?? undefined });
        } else {
          setStartupMessage('Vorhandenes Spiel wird geladen …');
          activeLease = await withStartupTimeout(repo.acquireHostLease(gameCode), 'Das Laden der Host-Sperre');
          if (activeLease === null) throw new Error('Diese Partie wird bereits von einer anderen aktiven Host-Instanz gesteuert. Schliesse dort den Tab oder versuche es nach 60 Sekunden erneut.');
          const snapshot = await withStartupTimeout(repo.getHostSnapshot(gameCode), 'Das Laden des Spielstands');
          initialPublic = normalisePublic(snapshot.public);
          const candidate = snapshot.gameState as unknown as Partial<GameState> | null;
          restoredGame = candidate?.phase === undefined ? null : candidate as GameState;
          const restoredContent = restoredGame?.content ?? (snapshot.gameState as unknown as { setup?: GameContent } | null)?.setup;
          if (restoredContent !== undefined) {
            gameContentRef.current = restoredContent;
            setGameContent(restoredContent);
          }
        }
        if (cancelled) return;
        leaseRef.current = activeLease;
        setLease(activeLease);
        publicRef.current = normalisePublic(initialPublic);
        gameRef.current = restoredGame;
        setPublicState(normalisePublic(initialPublic));
        setGameState(restoredGame);
        writeStoredSession({ role: 'host', gameCode });
        // Keep the already initialised host component alive. Navigating through
        // React Router here can change useNavigate's identity and re-run this
        // effect, causing a second createGame call for the same code.
        if (routeSetup.createFresh) window.history.replaceState(window.history.state, '', `#/host/${gameCode}`);
        unsubscribers.push(repo.subscribePublic(gameCode, (value) => {
          if (value === null) return;
          const normalised = normalisePublic(value);
          publicRef.current = normalised;
          setPublicState(normalised);
        }, (firebaseError) => setError(firebaseError.message)));
        unsubscribers.push(repo.subscribePresence(gameCode, setPresence));
        unsubscribers.push(repo.subscribeConnection(setConnected));
        const processor = new OrderedRequestProcessor(repo, gameCode, activeLease, handleRequest);
        processorRef.current = processor;
        processor.start();
        renewTimer = window.setInterval(() => {
          const currentLease = leaseRef.current;
          if (currentLease === null) return;
          void repo.renewHostLease(gameCode, currentLease).then((renewed) => {
            if (renewed === null) {
              processor.stop();
              setError('Die Host-Sperre ging verloren. Zur Sicherheit wurden alle Aktionen gestoppt.');
              return;
            }
            leaseRef.current = renewed;
            processor.replaceLease(renewed);
            processor.start();
            setLease(renewed);
          });
        }, 10_000);
      } catch (initialisationError) {
        setError(initialisationError instanceof Error ? initialisationError.message : 'Host konnte nicht gestartet werden.');
      }
    })();
    return () => {
      cancelled = true;
      unsubscribers.forEach((unsubscribe) => unsubscribe());
      processorRef.current?.stop();
      if (renewTimer !== 0) window.clearInterval(renewTimer);
    };
  }, [gameCode, handleRequest, routeSetup.createFresh]);

  const persistState = useCallback(async (next: GameState, transitionAt: number | null): Promise<boolean> => {
    const repo = repositoryRef.current;
    const activeLease = leaseRef.current;
    const before = publicRef.current;
    if (repo === null || activeLease === null || before === null) return false;
    const projection = projectLivePublic(next, before.players, before.revision + 1, transitionAt ?? undefined);
    const committed = await repo.commitHostState(gameCode, {
      lease: activeLease,
      expectedRevision: before.revision,
      publicPatch: projection,
      gameState: hostStateJson(next).gameState as JsonObject,
      portfolios: allPortfolios(next),
    });
    if (committed) applyLocal(next, projection);
    else setError('Der Spielzustand wurde zwischenzeitlich geändert. Bitte Ansicht neu laden.');
    return committed;
  }, [applyLocal, gameCode]);

  const startGame = useCallback(async () => {
    const currentPublic = publicRef.current;
    if (currentPublic === null) return;
    const players = Object.values(currentPublic.players).filter((player) => player.active);
    if (players.length < gameConfig.minPlayers) return;
    setBusy(true);
    try {
      const next = createInitialGameState(gameCode, players.map((player) => ({ id: player.id, name: player.displayName })), gameCode, Date.now(), gameConfig, gameContentRef.current);
      await persistState(next, Date.now() + Math.max(1, gameContentRef.current.introSlides.length) * 8_000);
    } catch (startError) {
      setError(startError instanceof Error ? startError.message : 'Partie konnte nicht gestartet werden.');
    } finally {
      setBusy(false);
    }
  }, [gameCode, persistState]);

  const skipIntroduction = useCallback(() => {
    const current = gameRef.current;
    if (current?.phase === 'introduction') void persistState(finishIntroduction(current), null);
  }, [persistState]);

  useEffect(() => {
    const state = gameState;
    const transitionAt = publicState?.transitionAt;
    if (state === null || transitionAt === null || transitionAt === undefined || (state.phase !== 'introduction' && state.phase !== 'result')) {
      setSecondsRemaining(0);
      return;
    }
    const updateSeconds = () => setSecondsRemaining(Math.max(0, Math.ceil((transitionAt - Date.now()) / 1_000)));
    updateSeconds();
    const countdown = window.setInterval(updateSeconds, 250);
    const timer = window.setTimeout(() => {
      const latest = gameRef.current;
      if (latest?.phase === 'introduction') void persistState(finishIntroduction(latest), null);
      else if (latest?.phase === 'result') void persistState(advanceToNextRound(latest), null);
    }, Math.max(0, transitionAt - Date.now()));
    return () => { window.clearInterval(countdown); window.clearTimeout(timer); };
  }, [gameState, persistState, publicState?.transitionAt]);

  const togglePause = useCallback(() => {
    const current = gameRef.current;
    if (current === null || current.phase === 'finished' || current.phase === 'introduction') return;
    const next = current.phase === 'paused' ? resumeGame(current) : pauseGame(current);
    const transition = next.phase === 'result' ? Date.now() + gameConfig.resultDisplayMs : null;
    void persistState(next, transition);
  }, [persistState]);

  const closeVote = useCallback(() => {
    const current = gameRef.current;
    if (current?.phase !== 'decision' || Object.keys(currentRound(current).votes).length === 0) return;
    const next = closeVoting(current, true);
    void persistState(next, next.phase === 'result' ? Date.now() + gameConfig.resultDisplayMs : null);
  }, [persistState]);

  const toggleAbsentPlayer = useCallback(() => {
    const current = gameRef.current;
    if (current?.phase !== 'decision') return;
    const name = window.prompt('Name der Person, deren Abstimmungsstatus geändert werden soll:');
    const player = Object.values(current.players).find((candidate) => candidate.name.toLocaleLowerCase('de-CH') === name?.trim().toLocaleLowerCase('de-CH'));
    if (player === undefined) return;
    void persistState(setPlayerVotingSuspended(current, player.id, !player.suspendedFromVoting), null);
  }, [persistState]);

  const removeLobbyPlayer = useCallback(async (playerId: string) => {
    const repo = repositoryRef.current;
    const current = publicRef.current;
    if (repo === null || current === null || current.status !== 'lobby') return;
    const players = Object.fromEntries(Object.entries(current.players).filter(([id]) => id !== playerId));
    const nextRevision = current.revision + 1;
    await update(ref(repo.database, `games/${gameCode}`), {
      'public/players': players,
      'public/playerCount': Object.keys(players).length,
      'public/revision': nextRevision,
      'public/updatedAt': Date.now(),
      [`private/identities/${playerId}`]: null,
      [`private/players/${playerId}`]: null,
      [`private/recoveryCodes/${playerId}`]: null,
    });
  }, [gameCode]);

  const resetGame = useCallback(() => {
    const current = gameRef.current;
    if (current === null || !window.confirm('Partie wirklich auf den Börsengang zurücksetzen?')) return;
    const players = current.playerOrder.map((id) => ({ id, name: current.players[id]?.name ?? id }));
    const resetContent = current.content ?? gameContentRef.current;
    const next = createInitialGameState(gameCode, players, `${gameCode}-${Date.now()}`, Date.now(), gameConfig, resetContent);
    void persistState(next, Date.now() + Math.max(1, resetContent.introSlides.length) * 8_000);
  }, [gameCode, persistState]);

  const newGame = () => {
    clearStoredSession();
    window.location.hash = '#/setup';
    window.location.reload();
  };

  const toggleSound = useCallback(() => {
    setSoundEnabled((current) => {
      const next = !current;
      if (next) {
        playGameSound('enabled');
        startBackgroundMusic(musicModeForState(gameRef.current));
      } else stopBackgroundMusic();
      return next;
    });
  }, []);

  const toggleNarration = useCallback(() => {
    setNarrationEnabled((current) => {
      const next = !current;
      if (next) {
        lastNarrationCueRef.current = '';
        speakNarration('Vorlesen ist eingeschaltet.');
      }
      else cancelNarration();
      return next;
    });
  }, []);

  useEffect(() => {
    if (!soundEnabled || gameState === null || gameState.phase === 'introduction' || gameState.phase === 'finished') return;
    const round = currentRound(gameState);
    const cue = `${gameState.phase}:${round.number}`;
    if (lastSoundCueRef.current === cue) return;
    lastSoundCueRef.current = cue;
    if (gameState.phase === 'decision') playGameSound('new-event');
    if (gameState.phase === 'result' && round.resolution) playGameSound(round.resolution.priceAfterCents >= round.resolution.priceBeforeCents ? 'positive' : 'negative');
  }, [gameState, soundEnabled]);

  useEffect(() => {
    if (!soundEnabled) return;
    setBackgroundMusicMode(musicModeForState(gameState));
  }, [gameState, soundEnabled]);

  useEffect(() => setBackgroundMusicDucked(narrationEnabled), [narrationEnabled]);

  useEffect(() => {
    if (!narrationEnabled || gameState === null) {
      if (!narrationEnabled) cancelNarration();
      return;
    }
    if (gameState.phase === 'introduction') return;
    if (gameState.phase !== 'decision' && gameState.phase !== 'result') {
      cancelNarration();
      return;
    }
    const round = currentRound(gameState);
    const cue = `${gameState.phase}:${round.number}`;
    if (lastNarrationCueRef.current === cue) return;
    lastNarrationCueRef.current = cue;
    if (gameState.phase === 'decision') speakNarration(decisionNarration(toEventView(gameState), round.number, gameConfig.rounds));
    else speakNarration(resultNarration(toRoundResultView(gameState)));
  }, [gameState, narrationEnabled]);

  useEffect(() => () => { cancelNarration(); stopBackgroundMusic(); }, []);

  if (error !== null) return <ErrorScreen message={error} onRetry={() => window.location.reload()} />;
  if (repository === null || lease === null || publicState === null) return <LoadingScreen message={startupMessage} />;
  const activeBrand = brandViewForContent(gameContent);
  const activeIntroSlides = introSlidesForContent(gameContent);
  const activeTickerItems = tickerItemsForContent(gameContent);

  if (publicState.status === 'lobby' || gameState === null) {
    const players = Object.values(publicState.players).map((player) => ({
      id: player.id,
      name: player.displayName,
      isConnected: presence[player.id]?.connected ?? player.connected,
    }));
    const joinUrl = createJoinUrl(gameCode);
    return (
      <HostLobbyPage
        brand={activeBrand}
        gameCode={gameCode}
        joinUrl={joinUrl}
        players={players}
        minPlayers={gameConfig.minPlayers}
        maxPlayers={gameConfig.maxPlayers}
        connection={connected ? 'online' : 'offline'}
        copied={copied}
        busy={busy}
        onCopyLink={() => { void copyText(joinUrl).then((success) => { setCopied(success); window.setTimeout(() => setCopied(false), 2_000); }); }}
        onRemovePlayer={(playerId) => { void removeLobbyPlayer(playerId); }}
        onStart={() => { void startGame(); }}
        onFullscreen={requestAppFullscreen}
        soundEnabled={soundEnabled}
        narrationEnabled={narrationEnabled}
        onToggleSound={toggleSound}
        onToggleNarration={toggleNarration}
      />
    );
  }

  if (gameState.phase === 'introduction') {
    const totalIntroSeconds = activeIntroSlides.length * 8;
    const elapsed = Math.max(0, totalIntroSeconds - secondsRemaining);
    const activeIndex = Math.min(activeIntroSlides.length - 1, Math.floor(elapsed / 8));
    return <IntroPresentationPage brand={activeBrand} slides={activeIntroSlides} activeIndex={activeIndex} secondsRemaining={secondsRemaining} onSkip={skipIntroduction} soundEnabled={soundEnabled} narrationEnabled={narrationEnabled} onToggleSound={toggleSound} onToggleNarration={toggleNarration} />;
  }
  const chart = toChartView(gameState);
  if (gameState.phase === 'finished') {
    const final = toFinalViews(gameState);
    return <FinalResultsPage brand={activeBrand} ranking={final.ranking} awards={final.awards} chartPoints={chart} finalMarketValue={final.finalMarketValue} onNewGame={newGame} />;
  }
  if (gameState.phase === 'result') {
    return (
      <RoundResultPage
        brand={activeBrand}
        result={toRoundResultView(gameState)}
        chartPoints={chart}
        latestTrade={toTradeFeed(gameState, 1)[0]}
        secondsToNextRound={secondsRemaining}
        hostMenu={{
          paused: false,
          soundEnabled,
          narrationEnabled,
          canCloseVote: false,
          onTogglePause: togglePause,
          onToggleSound: toggleSound,
          onToggleNarration: toggleNarration,
          onFullscreen: requestAppFullscreen,
          onReset: resetGame,
          onNewGame: newGame,
        }}
      />
    );
  }
  const round = currentRound(gameState);
  const connectedPlayers = gameState.playerOrder.filter((id) => presence[id]?.connected).length;
  const gameplayMenu = {
    paused: gameState.phase === 'paused',
    soundEnabled,
    narrationEnabled,
    canCloseVote: gameState.phase === 'decision' && votesCast(gameState) > 0,
    onTogglePause: togglePause,
    onToggleSound: toggleSound,
    onToggleNarration: toggleNarration,
    onFullscreen: requestAppFullscreen,
    onCloseVote: closeVote,
    onManagePlayers: toggleAbsentPlayer,
    onReset: resetGame,
    onNewGame: newGame,
  };
  if (gameState.phase === 'decision') {
    return (
      <HostDecisionPage
        brand={activeBrand}
        market={toMarketView(gameState)}
        event={toEventView(gameState)}
        round={round.number}
        totalRounds={gameConfig.rounds}
        votesCast={votesCast(gameState)}
        playerCount={gameState.playerOrder.length}
        connectedPlayers={connectedPlayers}
        connection={connected ? 'online' : 'offline'}
        onCloseVote={closeVote}
        hostMenu={gameplayMenu}
      />
    );
  }
  return (
    <DesktopHostTerminal
      brand={activeBrand}
      market={toMarketView(gameState)}
      chartPoints={chart}
      round={round.number}
      totalRounds={gameConfig.rounds}
      playerCount={gameState.playerOrder.length}
      connectedPlayers={connectedPlayers}
      connection={connected ? 'online' : 'offline'}
      transactions={toTradeFeed(gameState)}
      tickerItems={activeTickerItems}
      paused={gameState.phase === 'paused'}
      hostMenu={gameplayMenu}
    />
  );
}
