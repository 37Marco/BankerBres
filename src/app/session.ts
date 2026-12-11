export type StoredRole = 'host' | 'player';

export interface StoredSession {
  role: StoredRole;
  gameCode: string;
  playerId?: string;
  displayName?: string;
}

const STORAGE_KEY = 'bankerbres:last-session:v1';

export function readStoredSession(): StoredSession | null {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Partial<StoredSession> | null;
    if (parsed === null || (parsed.role !== 'host' && parsed.role !== 'player') || typeof parsed.gameCode !== 'string') return null;
    return {
      role: parsed.role,
      gameCode: parsed.gameCode,
      ...(typeof parsed.playerId === 'string' ? { playerId: parsed.playerId } : {}),
      ...(typeof parsed.displayName === 'string' ? { displayName: parsed.displayName } : {}),
    };
  } catch {
    return null;
  }
}

export function writeStoredSession(session: StoredSession): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
}

export function clearStoredSession(): void {
  localStorage.removeItem(STORAGE_KEY);
}

