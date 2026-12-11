import type { FirebaseOptions } from 'firebase/app';

const ENVIRONMENT_KEYS = {
  apiKey: 'VITE_FIREBASE_API_KEY',
  authDomain: 'VITE_FIREBASE_AUTH_DOMAIN',
  databaseURL: 'VITE_FIREBASE_DATABASE_URL',
  projectId: 'VITE_FIREBASE_PROJECT_ID',
  storageBucket: 'VITE_FIREBASE_STORAGE_BUCKET',
  messagingSenderId: 'VITE_FIREBASE_MESSAGING_SENDER_ID',
  appId: 'VITE_FIREBASE_APP_ID',
} as const;

export type FirebaseMode =
  | { mode: 'firebase'; options: FirebaseOptions }
  | { mode: 'demo'; reason: string; missingKeys: string[] };

type Environment = Record<string, string | undefined>;

function usable(value: string | undefined): value is string {
  if (value === undefined) return false;
  const trimmed = value.trim();
  return trimmed.length > 0 && !/^<.+>$/.test(trimmed) && !trimmed.includes('YOUR_');
}

/** Pure config detection: it never initializes an app or performs network I/O. */
export function detectFirebaseMode(environment: Environment = import.meta.env): FirebaseMode {
  const missingKeys = Object.values(ENVIRONMENT_KEYS).filter((key) => !usable(environment[key]));
  if (missingKeys.length > 0) {
    return {
      mode: 'demo',
      reason: 'Firebase ist nicht vollständig konfiguriert. Es werden keine Produktionsdaten verwendet.',
      missingKeys,
    };
  }

  const required = (key: string): string => {
    const value = environment[key];
    if (!usable(value)) throw new Error(`Fehlende Firebase-Konfiguration: ${key}`);
    return value.trim();
  };
  const databaseURL = required(ENVIRONMENT_KEYS.databaseURL);
  const options: FirebaseOptions = {
    apiKey: required(ENVIRONMENT_KEYS.apiKey),
    authDomain: required(ENVIRONMENT_KEYS.authDomain),
    databaseURL,
    projectId: required(ENVIRONMENT_KEYS.projectId),
    storageBucket: required(ENVIRONMENT_KEYS.storageBucket),
    messagingSenderId: required(ENVIRONMENT_KEYS.messagingSenderId),
    appId: required(ENVIRONMENT_KEYS.appId),
  };

  try {
    const url = new URL(databaseURL);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error('invalid protocol');
  } catch {
    return {
      mode: 'demo',
      reason: 'VITE_FIREBASE_DATABASE_URL ist keine gültige URL.',
      missingKeys: ['VITE_FIREBASE_DATABASE_URL'],
    };
  }

  return { mode: 'firebase', options };
}
