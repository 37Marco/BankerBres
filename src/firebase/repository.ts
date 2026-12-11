import type { Auth } from 'firebase/auth';
import {
  get,
  onChildAdded,
  onDisconnect,
  onValue,
  orderByChild,
  push,
  query,
  ref,
  remove,
  runTransaction,
  serverTimestamp,
  set,
  type Database,
} from 'firebase/database';
import type {
  HostLease,
  HostPatch,
  HostSnapshot,
  HostStateCommit,
  InitialGameData,
  JsonObject,
  NewPlayerRequest,
  PlayerRequest,
  PresenceState,
  PrivatePortfolio,
  PrivateVote,
  PublicGameState,
  RequestDecision,
  Unsubscribe,
} from './types';

const GAME_ID_PATTERN = /^[A-Z0-9]{6,10}$/;
const SAFE_KEY_PATTERN = /^[A-Za-z0-9_-]{1,80}$/;
const DEFAULT_REQUEST_TTL_MS = 45_000;
const MAX_REQUEST_TTL_MS = 120_000;
const DEFAULT_HOST_LEASE_MS = 60_000;

function assertGameId(gameId: string): void {
  if (!GAME_ID_PATTERN.test(gameId)) throw new Error('Ungültige Spiel-ID.');
}

function assertSafeKey(value: string, label: string): void {
  if (!SAFE_KEY_PATTERN.test(value)) throw new Error(`${label} enthält ungültige Zeichen.`);
}

function assertRound(round: number): void {
  if (!Number.isInteger(round) || round < 1 || round > 10) throw new Error('Ungültige Runde.');
}

function createToken(): string {
  // randomUUID() is only exposed in secure browser contexts. During local
  // multiplayer testing the host is opened via a plain HTTP LAN address, so
  // use getRandomValues(), which is also available there.
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return Array.from(bytes, (value) => value.toString(16).padStart(2, '0')).join('');
}

function assertHostPatch(patch: HostPatch): void {
  const forbidden = ['meta', 'host/lease', 'host/processedRequests', 'requests', 'presence'];
  for (const key of Object.keys(patch)) {
    if (key.startsWith('/') || key.includes('..') || forbidden.some((prefix) => key === prefix || key.startsWith(`${prefix}/`))) {
      throw new Error(`Nicht erlaubter Host-Patch-Pfad: ${key}`);
    }
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function valueAtPath(root: Record<string, unknown>, path: string): unknown {
  let current: unknown = root;
  for (const segment of path.split('/')) {
    if (!isRecord(current)) return undefined;
    current = current[segment];
  }
  return current;
}

function applyValueAtPath(root: Record<string, unknown>, path: string, value: unknown): void {
  const segments = path.split('/');
  const finalSegment = segments.pop();
  if (finalSegment === undefined) throw new Error('Leerer Firebase-Patch-Pfad.');
  let current = root;
  for (const segment of segments) {
    const child = current[segment];
    if (isRecord(child)) {
      current = child;
    } else {
      const replacement: Record<string, unknown> = {};
      current[segment] = replacement;
      current = replacement;
    }
  }
  if (value === null) Reflect.deleteProperty(current, finalSegment);
  else current[finalSegment] = value;
}

function isHostLease(value: unknown): value is HostLease {
  return isRecord(value)
    && typeof value.ownerUid === 'string'
    && typeof value.token === 'string'
    && typeof value.epoch === 'number'
    && typeof value.expiresAt === 'number';
}

export interface HostCommitOptions {
  request: PlayerRequest;
  lease: HostLease;
  decision: RequestDecision;
}

export class FirebaseGameRepository<TPublic extends PublicGameState = PublicGameState> {
  readonly database: Database;
  readonly auth: Auth;
  private clientSequence = 0;

  constructor(database: Database, auth: Auth) {
    this.database = database;
    this.auth = auth;
  }

  private requireUid(): string {
    const uid = this.auth.currentUser?.uid;
    if (uid === undefined) throw new Error('Firebase Anonymous Authentication ist noch nicht bereit.');
    return uid;
  }

  async createGame<TPublic extends PublicGameState>(gameId: string, initial: InitialGameData<TPublic>): Promise<HostLease> {
    assertGameId(gameId);
    const uid = this.requireUid();
    const now = Date.now();
    const lease: HostLease = {
      ownerUid: uid,
      token: createToken(),
      epoch: 1,
      expiresAt: now + DEFAULT_HOST_LEASE_MS,
    };
    await set(ref(this.database, `games/${gameId}`), {
      meta: { hostUid: uid, createdAt: now, schemaVersion: 1 },
      public: initial.public,
      private: { host: { gameState: initial.hostPrivate ?? {} }, players: {}, votes: {}, identities: {}, recoveryCodes: {} },
      host: { lease, processedRequests: {} },
      requests: {},
      presence: {},
    });
    return lease;
  }

  async acquireHostLease(gameId: string, durationMs = DEFAULT_HOST_LEASE_MS): Promise<HostLease | null> {
    assertGameId(gameId);
    const uid = this.requireUid();
    const token = createToken();
    const leaseRef = ref(this.database, `games/${gameId}/host/lease`);
    const result = await runTransaction(leaseRef, (current: HostLease | null) => {
      const now = Date.now();
      // A reload keeps the same persisted anonymous host identity. Let that
      // identity fence its stale tab immediately instead of locking itself out
      // until the previous 15-second lease expires. A different identity still
      // cannot take over an active lease (and is denied by the database rules).
      if (current !== null && current.expiresAt > now && current.ownerUid !== uid) return;
      return {
        ownerUid: uid,
        token,
        epoch: (current?.epoch ?? 0) + 1,
        expiresAt: now + durationMs,
      } satisfies HostLease;
    }, { applyLocally: false });
    return result.committed ? (result.snapshot.val() as HostLease) : null;
  }

  async renewHostLease(gameId: string, lease: HostLease, durationMs = DEFAULT_HOST_LEASE_MS): Promise<HostLease | null> {
    assertGameId(gameId);
    const leaseRef = ref(this.database, `games/${gameId}/host/lease`);
    // Read the authoritative fence first, then write back that exact
    // token/epoch with a later expiry. The rules require the token to remain
    // unchanged within an epoch, so a stale tab cannot overwrite a newer
    // lease even if it races this write.
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const currentSnapshot = await get(leaseRef);
      const observed = currentSnapshot.val() as HostLease | null;
      if (observed === null || observed.token !== lease.token || observed.epoch !== lease.epoch) return null;
      const renewed = { ...observed, expiresAt: Date.now() + durationMs } satisfies HostLease;
      try {
        await set(leaseRef, renewed);
        return renewed;
      } catch (error) {
        const code = isRecord(error) && typeof error.code === 'string' ? error.code.toLowerCase() : '';
        if (!code.includes('permission-denied')) throw error;
      }
    }
    return null;
  }

  async releaseHostLease(gameId: string, lease: HostLease): Promise<void> {
    assertGameId(gameId);
    await runTransaction(ref(this.database, `games/${gameId}/host/lease`), (current: HostLease | null) => {
      if (current?.token !== lease.token || current.epoch !== lease.epoch) return;
      return { ...current, expiresAt: 0 } satisfies HostLease;
    }, { applyLocally: false });
  }

  subscribePublic(
    gameId: string,
    listener: (state: TPublic | null) => void,
    onError?: (error: Error) => void,
  ): Unsubscribe {
    assertGameId(gameId);
    return onValue(
      ref(this.database, `games/${gameId}/public`),
      (snapshot) => listener(snapshot.exists() ? (snapshot.val() as TPublic) : null),
      onError,
    );
  }

  subscribeOwnPortfolio(
    gameId: string,
    playerId: string,
    listener: (portfolio: PrivatePortfolio | null) => void,
    onError?: (error: Error) => void,
  ): Unsubscribe {
    assertGameId(gameId);
    assertSafeKey(playerId, 'Spieler-ID');
    return onValue(
      ref(this.database, `games/${gameId}/private/players/${playerId}`),
      (snapshot) => listener(snapshot.exists() ? (snapshot.val() as PrivatePortfolio) : null),
      onError,
    );
  }

  subscribeOwnIdentity(gameId: string, listener: (playerId: string | null) => void): Unsubscribe {
    assertGameId(gameId);
    const uid = this.requireUid();
    return onValue(ref(this.database, `games/${gameId}/private/identities/${uid}`), (snapshot) => {
      listener(snapshot.exists() ? (snapshot.val() as string) : null);
    });
  }

  /** Restores the player's own secret selection without exposing vote totals. */
  subscribeOwnVote(
    gameId: string,
    round: number,
    playerId: string,
    listener: (vote: PrivateVote | null) => void,
    onError?: (error: Error) => void,
  ): Unsubscribe {
    assertGameId(gameId);
    assertRound(round);
    assertSafeKey(playerId, 'Spieler-ID');
    return onValue(
      ref(this.database, `games/${gameId}/private/votes/${round}/${playerId}`),
      (snapshot) => listener(snapshot.exists() ? (snapshot.val() as PrivateVote) : null),
      onError,
    );
  }

  subscribeHostRequests(
    gameId: string,
    listener: (request: PlayerRequest) => void,
    onError?: (error: Error) => void,
  ): Unsubscribe {
    assertGameId(gameId);
    const requestQuery = query(ref(this.database, `games/${gameId}/requests`), orderByChild('createdAt'));
    return onChildAdded(requestQuery, (snapshot) => listener(snapshot.val() as PlayerRequest), onError);
  }

  async enqueueRequest(
    gameId: string,
    request: NewPlayerRequest,
    ttlMs = DEFAULT_REQUEST_TTL_MS,
  ): Promise<string> {
    assertGameId(gameId);
    if (!Number.isInteger(request.baseRevision) || request.baseRevision < 0) throw new Error('Ungültige Basisrevision.');
    if (ttlMs < 5_000 || ttlMs > MAX_REQUEST_TTL_MS) throw new Error('Ungültige Request-TTL.');
    const uid = this.requireUid();
    const requestRef = push(ref(this.database, `games/${gameId}/requests`));
    const id = requestRef.key;
    const now = Date.now();
    const playerId = request.playerId ?? uid;
    assertSafeKey(playerId, 'Spieler-ID');
    this.clientSequence += 1;
    await set(requestRef, {
      id,
      type: request.type,
      playerUid: uid,
      playerId,
      createdAt: serverTimestamp(),
      expiresAt: now + ttlMs,
      baseRevision: request.baseRevision,
      clientSequence: this.clientSequence,
      status: 'pending',
      payload: request.payload,
    });
    return id;
  }

  subscribeRequest(gameId: string, requestId: string, listener: (request: PlayerRequest | null) => void): Unsubscribe {
    assertGameId(gameId);
    assertSafeKey(requestId, 'Request-ID');
    return onValue(ref(this.database, `games/${gameId}/requests/${requestId}`), (snapshot) => {
      listener(snapshot.exists() ? (snapshot.val() as PlayerRequest) : null);
    });
  }

  async commitRequest(gameId: string, options: HostCommitOptions): Promise<boolean> {
    assertGameId(gameId);
    assertHostPatch(options.decision.patch ?? {});
    const gameRef = ref(this.database, `games/${gameId}`);
    // Root transactions need a complete local snapshot on their first update
    // callback. The host otherwise only has child listeners (public, requests),
    // so an incomplete cached object can make the callback abort before RTDB
    // consults the server value.
    const authoritativeSnapshot = await get(gameRef);
    const authoritativeValue = authoritativeSnapshot.val() as unknown;
    const processedAt = Date.now();
    let abortReason = 'transaction-not-committed';
    const result = await runTransaction(gameRef, (current: unknown) => {
      // RTDB transactions invoke the updater first with the local cache. This
      // client only listens to child paths, so that first root value can be
      // null even after get(). Seed that first pass with the authoritative
      // snapshot; Firebase still compares it atomically and reruns the updater
      // with newer server data if another write won the race.
      const base = isRecord(current) ? current : authoritativeValue;
      if (!isRecord(base)) {
        abortReason = 'root-snapshot-missing';
        return;
      }
      const currentLease = valueAtPath(base, 'host/lease');
      if (!isHostLease(currentLease)) {
        abortReason = 'lease-missing';
        return;
      }
      if (currentLease.token !== options.lease.token || currentLease.epoch !== options.lease.epoch) {
        abortReason = 'lease-fence-mismatch';
        return;
      }
      if (currentLease.expiresAt <= Date.now()) {
        abortReason = 'lease-expired';
        return;
      }
      if (valueAtPath(base, `host/processedRequests/${options.request.id}`) !== undefined) {
        abortReason = 'already-processed';
        return current;
      }

      const currentRevision = valueAtPath(base, 'public/revision');
      if (typeof currentRevision !== 'number' || !Number.isInteger(currentRevision)) {
        abortReason = 'revision-missing';
        return;
      }
      if (options.decision.expectedRevision !== undefined && currentRevision !== options.decision.expectedRevision) {
        abortReason = 'revision-mismatch';
        return;
      }

      const next = structuredClone(base);
      const patch: Record<string, unknown> = {
        ...(options.decision.patch ?? {}),
        [`host/processedRequests/${options.request.id}`]: {
          accepted: options.decision.accepted,
          processedAt,
          baseRevision: options.request.baseRevision,
          sequence: currentRevision + 1,
        },
        [`requests/${options.request.id}/status`]: options.decision.accepted ? 'accepted' : 'rejected',
        [`requests/${options.request.id}/processedAt`]: processedAt,
        'public/revision': currentRevision + 1,
        'public/updatedAt': processedAt,
      };
      if (options.decision.rejectionCode !== undefined) {
        patch[`requests/${options.request.id}/rejectionCode`] = options.decision.rejectionCode;
      }
      for (const [path, value] of Object.entries(patch)) applyValueAtPath(next, path, value);
      abortReason = 'none';
      return next;
    }, { applyLocally: false });
    if (!result.committed) console.error(`Host request ${options.request.id} transaction aborted: ${abortReason}`);
    return result.committed;
  }

  /** Reads only the host-owned subtrees needed to resume after a refresh. */
  async getHostSnapshot<TGameState extends JsonObject = JsonObject>(
    gameId: string,
  ): Promise<HostSnapshot<TPublic, TGameState>> {
    assertGameId(gameId);
    const [publicSnapshot, stateSnapshot, portfoliosSnapshot, leaseSnapshot] = await Promise.all([
      get(ref(this.database, `games/${gameId}/public`)),
      get(ref(this.database, `games/${gameId}/private/host/gameState`)),
      get(ref(this.database, `games/${gameId}/private/players`)),
      get(ref(this.database, `games/${gameId}/host/lease`)),
    ]);
    if (!publicSnapshot.exists()) throw new Error('Spiel nicht gefunden.');
    return {
      public: publicSnapshot.val() as TPublic,
      gameState: stateSnapshot.exists() ? (stateSnapshot.val() as TGameState) : null,
      portfolios: (portfoliosSnapshot.val() as Record<string, PrivatePortfolio> | null) ?? {},
      lease: leaseSnapshot.exists() ? (leaseSnapshot.val() as HostLease) : null,
    };
  }

  /**
   * Atomically publishes a host tick (projection, authoritative state and any
   * changed portfolios). It checks lease token/epoch/expiry immediately before
   * the multi-location update and optionally rejects a stale base revision.
   */
  async commitHostState(gameId: string, commit: HostStateCommit<TPublic>): Promise<boolean> {
    assertGameId(gameId);
    const now = Date.now();
    const gameRef = ref(this.database, `games/${gameId}`);
    const authoritativeSnapshot = await get(gameRef);
    const authoritativeValue = authoritativeSnapshot.val() as unknown;
    const result = await runTransaction(gameRef, (current: unknown) => {
      const base = isRecord(current) ? current : authoritativeValue;
      if (!isRecord(base)) return;
      const currentLease = valueAtPath(base, 'host/lease');
      const revision = valueAtPath(base, 'public/revision');
      if (
        !isHostLease(currentLease)
        || typeof revision !== 'number'
        || !Number.isInteger(revision)
        || currentLease.token !== commit.lease.token
        || currentLease.epoch !== commit.lease.epoch
        || currentLease.expiresAt <= Date.now()
        || (commit.expectedRevision !== undefined && commit.expectedRevision !== revision)
      ) return;

      const next = structuredClone(base);
      const patch: Record<string, unknown> = {
        'public/revision': revision + 1,
        'public/updatedAt': now,
      };
      for (const [key, value] of Object.entries(commit.publicPatch ?? {})) {
        if (key === 'revision' || key === 'updatedAt' || value === undefined) continue;
        assertSafeKey(key, 'Öffentliches Feld');
        patch[`public/${key}`] = value;
      }
      if (commit.gameState !== undefined) patch['private/host/gameState'] = commit.gameState;
      for (const [playerId, portfolio] of Object.entries(commit.portfolios ?? {})) {
        assertSafeKey(playerId, 'Spieler-ID');
        patch[`private/players/${playerId}`] = portfolio;
      }
      for (const [path, value] of Object.entries(patch)) applyValueAtPath(next, path, value);
      return next;
    }, { applyLocally: false });
    return result.committed;
  }

  async approveReassignment(
    gameId: string,
    request: PlayerRequest,
    lease: HostLease,
    portfolioPlayerId: string,
  ): Promise<boolean> {
    assertSafeKey(portfolioPlayerId, 'Spieler-ID');
    return this.commitRequest(gameId, {
      request,
      lease,
      decision: {
        accepted: true,
        patch: {
          [`private/identities/${request.playerUid}`]: portfolioPlayerId,
          [`public/players/${portfolioPlayerId}/authUid`]: request.playerUid,
        },
      },
    });
  }

  attachPresence(gameId: string): Unsubscribe {
    assertGameId(gameId);
    const uid = this.requireUid();
    const connectedRef = ref(this.database, '.info/connected');
    const presenceRef = ref(this.database, `games/${gameId}/presence/${uid}`);
    const unsubscribe = onValue(connectedRef, (snapshot) => {
      if (snapshot.val() !== true) return;
      const online: PresenceState = { authUid: uid, connected: true, lastChanged: Date.now() };
      void onDisconnect(presenceRef).set({
        authUid: uid,
        connected: false,
        lastChanged: serverTimestamp(),
      }).then(() => set(presenceRef, online));
    });
    return () => {
      unsubscribe();
      void remove(presenceRef);
    };
  }

  subscribePresence(
    gameId: string,
    listener: (presence: Record<string, PresenceState>) => void,
  ): Unsubscribe {
    assertGameId(gameId);
    return onValue(ref(this.database, `games/${gameId}/presence`), (snapshot) => {
      listener((snapshot.val() as Record<string, PresenceState> | null) ?? {});
    });
  }

  subscribeConnection(listener: (connected: boolean) => void): Unsubscribe {
    return onValue(ref(this.database, '.info/connected'), (snapshot) => listener(snapshot.val() === true));
  }

  async setHostPrivate(gameId: string, value: JsonObject): Promise<void> {
    assertGameId(gameId);
    await set(ref(this.database, `games/${gameId}/private/host/gameState`), value);
  }
}
