import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { useEffect, useState } from 'react';
import { getFirebaseRuntime } from '../firebase';

export interface HostAuthState {
  readonly user: User | null;
  readonly loading: boolean;
  readonly error: string | null;
}

export function isHostUser(user: User | null): user is User {
  return user !== null && !user.isAnonymous;
}

export function useHostAuth(): HostAuthState {
  const [state, setState] = useState<HostAuthState>({ user: null, loading: true, error: null });
  useEffect(() => {
    let unsubscribe: () => void = () => undefined;
    let cancelled = false;
    void getFirebaseRuntime().then(({ auth }) => {
      if (cancelled) return;
      unsubscribe = onAuthStateChanged(auth, (user) => setState({ user, loading: false, error: null }), (error) => setState({ user: null, loading: false, error: error.message }));
    }).catch((error: unknown) => setState({ user: null, loading: false, error: error instanceof Error ? error.message : 'Firebase Authentication ist nicht verfügbar.' }));
    return () => { cancelled = true; unsubscribe(); };
  }, []);
  return state;
}

export async function signInHostWithGoogle(): Promise<User> {
  const { auth } = await getFirebaseRuntime();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return (await signInWithPopup(auth, provider)).user;
}

export async function signOutHost(): Promise<void> {
  const { auth } = await getFirebaseRuntime();
  await signOut(auth);
}
