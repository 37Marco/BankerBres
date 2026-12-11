import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  setPersistence,
  signInAnonymously,
  type Auth,
  type User,
} from 'firebase/auth';
import { getDatabase, type Database } from 'firebase/database';
import { detectFirebaseMode, type FirebaseMode } from './config';

export interface FirebaseRuntime {
  app: FirebaseApp;
  auth: Auth;
  database: Database;
}

export class FirebaseConfigurationError extends Error {
  readonly mode: Extract<FirebaseMode, { mode: 'demo' }>;

  constructor(mode: Extract<FirebaseMode, { mode: 'demo' }>) {
    super(mode.reason);
    this.name = 'FirebaseConfigurationError';
    this.mode = mode;
  }
}

let runtimePromise: Promise<FirebaseRuntime> | undefined;

/**
 * Lazily initializes Firebase. Calling detectFirebaseMode alone is always safe in
 * tests and demo mode; this function throws before any SDK network activity when
 * configuration is missing.
 */
export function getFirebaseRuntime(): Promise<FirebaseRuntime> {
  const mode = detectFirebaseMode();
  if (mode.mode === 'demo') return Promise.reject(new FirebaseConfigurationError(mode));

  runtimePromise ??= (async () => {
    const appName = 'bankerbres-web';
    const existing = getApps().find((candidate) => candidate.name === appName);
    const app = existing ?? initializeApp(mode.options, appName);
    const auth = getAuth(app);
    await setPersistence(auth, browserLocalPersistence);
    // Firebase restores a persisted anonymous session asynchronously. Without
    // waiting here, currentUser can still be null and signInAnonymously would
    // create a different UID on every reload, orphaning games created before it.
    await auth.authStateReady();
    return { app, auth, database: getDatabase(app) };
  })();

  return runtimePromise;
}

/** Anonymous identities survive reloads in the same browser via LOCAL persistence. */
export async function requireAnonymousUser(auth: Auth): Promise<User> {
  await auth.authStateReady();
  if (auth.currentUser !== null) return auth.currentUser;
  const credential = await signInAnonymously(auth);
  return credential.user;
}

/** Test helper for injected emulator runtimes; never call in application code. */
export function runtimeFromApp(app: FirebaseApp): FirebaseRuntime {
  return { app: getApp(app.name), auth: getAuth(app), database: getDatabase(app) };
}
