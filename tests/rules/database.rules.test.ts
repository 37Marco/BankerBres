/// <reference types="node" />
/* eslint-disable @typescript-eslint/no-unsafe-class-instance-assignment */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { get, ref, runTransaction, set, update } from 'firebase/database';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

const emulator = process.env.FIREBASE_DATABASE_EMULATOR_HOST;
const describeWithEmulator = emulator === undefined ? describe.skip : describe;

const HOST_UID = 'host-user-0001';
const PLAYER_UID = 'player-user-0001';
const OTHER_UID = 'other-user-00002';
const GAME_ID = 'ABC123';

function publicState() {
  return {
    gameId: GAME_ID,
    status: 'lobby',
    phase: 'lobby',
    round: 0,
    roundCount: 10,
    revision: 0,
    tradeOpen: false,
    playerCount: 2,
    votedCount: 0,
    priceRappen: 100_000,
    referencePriceRappen: 100_000,
    availableShares: 0,
    totalShares: 2_000,
    updatedAt: Date.now(),
  };
}

function portfolio(playerId: string) {
  return {
    playerId,
    cashRappen: 0,
    shares: 1_000,
    tradingVolumeRappen: 0,
    updatedAt: Date.now(),
  };
}

describeWithEmulator('Realtime Database Security Rules', () => {
  let environment: RulesTestEnvironment;

  beforeAll(async () => {
    const [host, portText] = (emulator ?? '127.0.0.1:9000').split(':');
    environment = await initializeTestEnvironment({
      projectId: 'bankerbres-rules-test',
      database: {
        host,
        port: Number(portText),
        rules: await readFile(resolve(process.cwd(), 'database.rules.json'), 'utf8'),
      },
    });
  });

  beforeEach(async () => {
    await environment.clearDatabase();
    await environment.withSecurityRulesDisabled(async (context) => {
      const db = context.database();
      await set(ref(db, `games/${GAME_ID}`), {
        meta: { hostUid: HOST_UID, createdAt: Date.now(), schemaVersion: 1 },
        public: publicState(),
        private: {
          players: {
            p1: portfolio('p1'),
            p2: portfolio('p2'),
          },
          identities: {
            [PLAYER_UID]: 'p1',
            [OTHER_UID]: 'p2',
          },
          recoveryCodes: {
            p1: { playerId: 'p1', authUid: PLAYER_UID, code: 'ABCD2345', createdAt: Date.now() },
            p2: { playerId: 'p2', authUid: OTHER_UID, code: 'EFGH6789', createdAt: Date.now() },
          },
          votes: {
            1: {
              p1: { optionId: 'a', updatedAt: Date.now() },
              p2: { optionId: 'b', updatedAt: Date.now() },
            },
          },
        },
        host: {
          lease: { ownerUid: HOST_UID, token: '1234567890abcdef', epoch: 1, expiresAt: Date.now() + 15_000 },
        },
      });
    });
  });

  afterAll(async () => environment.cleanup());

  it('ist tatsächlich mit dem lokalen Emulator verbunden', () => {
    expect(emulator).toBeDefined();
  });

  it('erlaubt einem authentifizierten Host, eine neue Partie anzulegen', async () => {
    const hostDb = environment.authenticatedContext(HOST_UID).database();
    const now = Date.now();
    await assertSucceeds(set(ref(hostDb, 'games/NEW123'), {
      meta: { hostUid: HOST_UID, createdAt: now, schemaVersion: 1 },
      public: { ...publicState(), gameId: 'NEW123', playerCount: 0, totalShares: 0, updatedAt: now },
      private: { host: { gameState: { lobby: true } } },
      host: { lease: { ownerUid: HOST_UID, token: 'abcdef1234567890', epoch: 1, expiresAt: now + 15_000 } },
    }));
  });

  it('isoliert gespeicherte Spiele nach Host-Konto und blockiert anonyme Konten', async () => {
    const googleHost = environment.authenticatedContext(HOST_UID, { firebase: { sign_in_provider: 'google.com' } }).database();
    const anonymousHost = environment.authenticatedContext(PLAYER_UID, { firebase: { sign_in_provider: 'anonymous' } }).database();
    const otherHost = environment.authenticatedContext(OTHER_UID, { firebase: { sign_in_provider: 'google.com' } }).database();
    const template = {
      id: 'template001', name: 'Nexora Abend', createdAt: Date.now(), updatedAt: Date.now(),
      content: {
        brand: { beerName: 'Nexora', breweryName: 'Nexora Werke', ticker: 'NXR' },
        introSlides: [{ id: 'a', eyebrow: 'A', title: 'A', text: 'A' }],
        events: { event1: { id: 'event1' } },
      },
    };
    await assertSucceeds(set(ref(googleHost, `users/${HOST_UID}/templates/template001`), template));
    await assertFails(get(ref(otherHost, `users/${HOST_UID}/templates/template001`)));
    await assertFails(set(ref(anonymousHost, `users/${PLAYER_UID}/templates/template001`), template));
  });

  it('erlaubt dem Host, einen Join-Request atomar zu verarbeiten', async () => {
    const joiningUid = 'joining-user-00003';
    const joiningDb = environment.authenticatedContext(joiningUid).database();
    const hostDb = environment.authenticatedContext(HOST_UID).database();
    const now = Date.now();
    const requestId = 'join_request_1';
    await assertSucceeds(set(ref(joiningDb, `games/${GAME_ID}/presence/${joiningUid}`), {
      authUid: joiningUid,
      connected: true,
      lastChanged: now,
    }));
    await assertSucceeds(set(ref(joiningDb, `games/${GAME_ID}/requests/${requestId}`), {
      id: requestId,
      type: 'join',
      playerUid: joiningUid,
      playerId: joiningUid,
      createdAt: now,
      expiresAt: now + 45_000,
      baseRevision: 0,
      clientSequence: 1,
      status: 'pending',
      payload: { displayName: 'Testspieler' },
    }));

    const gameRef = ref(hostDb, `games/${GAME_ID}`);
    const authoritativeGame = (await get(gameRef)).val();
    const joinCommit = await assertSucceeds(runTransaction(gameRef, (cached) => {
      const current = cached ?? structuredClone(authoritativeGame);
      if (current === null) return;
      const processedAt = Date.now();
      current.public.players ??= {};
      current.public.players[joiningUid] = {
        id: joiningUid,
        displayName: 'Testspieler',
        connected: true,
        joinedAt: processedAt,
        active: true,
      };
      current.public.playerCount = 3;
      current.public.revision = Number(current.public.revision) + 1;
      current.public.updatedAt = processedAt;
      current.private.identities[joiningUid] = joiningUid;
      current.private.players[joiningUid] = portfolio(joiningUid);
      current.private.recoveryCodes[joiningUid] = {
        playerId: joiningUid,
        authUid: joiningUid,
        code: 'JKLM2345',
        createdAt: processedAt,
      };
      current.host.processedRequests ??= {};
      current.host.processedRequests[requestId] = {
        accepted: true,
        processedAt,
        baseRevision: 0,
        sequence: Number(current.public.revision),
      };
      current.requests[requestId].status = 'accepted';
      current.requests[requestId].processedAt = processedAt;
      return current;
    }, { applyLocally: false }));
    expect(joinCommit.committed).toBe(true);
  });

  it('blockiert einen zweiten Join nicht durch einen alten verarbeiteten Request', async () => {
    const secondUid = 'joining-user-00004';
    const secondDb = environment.authenticatedContext(secondUid).database();
    const hostDb = environment.authenticatedContext(HOST_UID).database();
    const now = Date.now();

    await environment.withSecurityRulesDisabled(async (context) => {
      await set(ref(context.database(), `games/${GAME_ID}/requests/old_join_request`), {
        id: 'old_join_request',
        type: 'join',
        playerUid: 'joining-user-00003',
        playerId: 'joining-user-00003',
        createdAt: now - 120_000,
        expiresAt: now - 60_000,
        baseRevision: 0,
        clientSequence: 1,
        status: 'accepted',
        processedAt: now - 119_000,
        payload: { displayName: 'Erster Spieler' },
      });
    });

    const requestId = 'join_request_2';
    await assertSucceeds(set(ref(secondDb, `games/${GAME_ID}/requests/${requestId}`), {
      id: requestId,
      type: 'join',
      playerUid: secondUid,
      playerId: secondUid,
      createdAt: now,
      expiresAt: now + 45_000,
      baseRevision: 0,
      clientSequence: 1,
      status: 'pending',
      payload: { displayName: 'Zweiter Spieler' },
    }));

    const gameRef = ref(hostDb, `games/${GAME_ID}`);
    const authoritativeGame = (await get(gameRef)).val();
    const secondJoinCommit = await assertSucceeds(runTransaction(gameRef, (cached) => {
      const current = cached ?? structuredClone(authoritativeGame);
      if (current === null) return;
      const processedAt = Date.now();
      current.public.revision = Number(current.public.revision) + 1;
      current.public.updatedAt = processedAt;
      current.requests[requestId].status = 'accepted';
      current.requests[requestId].processedAt = processedAt;
      current.host.processedRequests ??= {};
      current.host.processedRequests[requestId] = {
        accepted: true,
        processedAt,
        baseRevision: 0,
        sequence: Number(current.public.revision),
      };
      return current;
    }, { applyLocally: false }));
    expect(secondJoinCommit.committed).toBe(true);
  });

  it('verweigert nicht authentifizierte Zugriffe und das Auflisten aller Spiele', async () => {
    const anonymousDb = environment.unauthenticatedContext().database();
    const playerDb = environment.authenticatedContext(PLAYER_UID).database();
    await assertFails(get(ref(anonymousDb, `games/${GAME_ID}/public`)));
    await assertFails(get(ref(playerDb, 'games')));
    await assertSucceeds(get(ref(playerDb, `games/${GAME_ID}/public`)));
  });

  it('isoliert Depots und geheime Stimmen', async () => {
    const playerDb = environment.authenticatedContext(PLAYER_UID).database();
    await assertSucceeds(get(ref(playerDb, `games/${GAME_ID}/private/players/p1`)));
    await assertFails(get(ref(playerDb, `games/${GAME_ID}/private/players/p2`)));
    await assertSucceeds(get(ref(playerDb, `games/${GAME_ID}/private/votes/1/p1`)));
    await assertFails(get(ref(playerDb, `games/${GAME_ID}/private/votes/1/p2`)));
    await assertSucceeds(get(ref(playerDb, `games/${GAME_ID}/private/recoveryCodes/p1`)));
    await assertFails(get(ref(playerDb, `games/${GAME_ID}/private/recoveryCodes/p2`)));
  });

  it('verhindert direkte Portfolio- und Kursmanipulation', async () => {
    const playerDb = environment.authenticatedContext(PLAYER_UID).database();
    await assertFails(update(ref(playerDb, `games/${GAME_ID}/private/players/p1`), { cashRappen: 99_000_000 }));
    await assertFails(update(ref(playerDb, `games/${GAME_ID}/public`), { priceRappen: 1 }));
  });

  it('akzeptiert nur eigene, kurzlebige und erlaubte Requests', async () => {
    const playerDb = environment.authenticatedContext(PLAYER_UID).database();
    const now = Date.now();
    const valid = {
      id: 'request_1',
      type: 'buy',
      playerUid: PLAYER_UID,
      playerId: 'p1',
      createdAt: now,
      expiresAt: now + 30_000,
      baseRevision: 0,
      clientSequence: 1,
      status: 'pending',
      payload: { quantity: 3 },
    };
    await assertSucceeds(set(ref(playerDb, `games/${GAME_ID}/requests/request_1`), valid));
    await assertFails(set(ref(playerDb, `games/${GAME_ID}/requests/request_2`), {
      ...valid,
      id: 'request_2',
      playerId: 'p2',
      clientSequence: 2,
    }));
    await assertFails(set(ref(playerDb, `games/${GAME_ID}/requests/request_3`), {
      ...valid,
      id: 'request_3',
      expiresAt: now - 1,
      clientSequence: 3,
    }));
  });

  it('erlaubt weder Host-Übernahme noch Lease-Diebstahl', async () => {
    const hostDb = environment.authenticatedContext(HOST_UID).database();
    const otherDb = environment.authenticatedContext(OTHER_UID).database();
    await assertFails(update(ref(hostDb, `games/${GAME_ID}/meta`), { hostUid: OTHER_UID }));
    await assertFails(set(ref(otherDb, `games/${GAME_ID}/host/lease`), {
      ownerUid: OTHER_UID,
      token: 'fedcba0987654321',
      epoch: 2,
      expiresAt: Date.now() + 15_000,
    }));
  });

  it('erlaubt dem Host nur die Verlängerung seiner aktuellen Lease', async () => {
    const hostDb = environment.authenticatedContext(HOST_UID).database();
    const leaseRef = ref(hostDb, `games/${GAME_ID}/host/lease`);
    const current = (await get(leaseRef)).val() as {
      ownerUid: string;
      token: string;
      epoch: number;
      expiresAt: number;
    };
    await assertSucceeds(set(leaseRef, { ...current, expiresAt: Date.now() + 15_000 }));
    await assertFails(set(leaseRef, {
      ...current,
      token: 'a-different-token',
      expiresAt: Date.now() + 15_000,
    }));
  });

  it('erlaubt dem Host einen atomaren Multi-Location-Commit', async () => {
    const hostDb = environment.authenticatedContext(HOST_UID).database();
    const now = Date.now();
    await assertSucceeds(update(ref(hostDb, `games/${GAME_ID}`), {
      'public/revision': 1,
      'public/updatedAt': now,
      'private/players/p1/cashRappen': 10_000,
      'private/players/p1/shares': 999,
      'host/processedRequests/request_1': {
        accepted: true,
        processedAt: now,
        baseRevision: 0,
        sequence: 1,
      },
    }));
  });
});
