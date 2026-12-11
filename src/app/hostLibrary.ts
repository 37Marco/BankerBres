import { get, onValue, ref, remove, set, update } from 'firebase/database';
import type { GameContent } from '../domain';
import { getFirebaseRuntime } from '../firebase';

export interface HostTemplate {
  readonly id: string;
  readonly name: string;
  readonly content: GameContent;
  readonly createdAt: number;
  readonly updatedAt: number;
}

export interface HostGameSummary {
  readonly gameCode: string;
  readonly name: string;
  readonly status: string;
  readonly createdAt: number;
  readonly updatedAt: number;
  readonly templateId?: string;
}

async function hostContext() {
  const runtime = await getFirebaseRuntime();
  await runtime.auth.authStateReady();
  const user = runtime.auth.currentUser;
  if (user === null || user.isAnonymous) throw new Error('Bitte zuerst als Host anmelden.');
  return { ...runtime, user };
}

function recordValues<T>(value: unknown): T[] {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return [];
  return Object.entries(value).map(([id, item]) => ({ ...(item as T), id }));
}

export async function saveHostTemplate(name: string, content: GameContent, existingId?: string): Promise<HostTemplate> {
  const { database, user } = await hostContext();
  const id = existingId ?? crypto.randomUUID().replaceAll('-', '');
  const now = Date.now();
  const existing = existingId ? (await get(ref(database, `users/${user.uid}/templates/${id}`))).val() as Partial<HostTemplate> | null : null;
  const template: HostTemplate = { id, name: name.trim() || content.brand.beerName, content, createdAt: existing?.createdAt ?? now, updatedAt: now };
  await set(ref(database, `users/${user.uid}/templates/${id}`), template);
  return template;
}

export async function getHostTemplate(id: string): Promise<HostTemplate | null> {
  const { database, user } = await hostContext();
  const value = (await get(ref(database, `users/${user.uid}/templates/${id}`))).val() as HostTemplate | null;
  return value === null ? null : { ...value, id };
}

export async function deleteHostTemplate(id: string): Promise<void> {
  const { database, user } = await hostContext();
  await remove(ref(database, `users/${user.uid}/templates/${id}`));
}

export async function subscribeHostLibrary(onTemplates: (items: HostTemplate[]) => void, onGames: (items: HostGameSummary[]) => void): Promise<() => void> {
  const { database, user } = await hostContext();
  const stopTemplates = onValue(ref(database, `users/${user.uid}/templates`), (snapshot) => onTemplates(recordValues<HostTemplate>(snapshot.val()).sort((a, b) => b.updatedAt - a.updatedAt)));
  const stopGames = onValue(ref(database, `users/${user.uid}/games`), (snapshot) => onGames(recordValues<HostGameSummary>(snapshot.val()).sort((a, b) => b.updatedAt - a.updatedAt)));
  return () => { stopTemplates(); stopGames(); };
}

export async function upsertHostGameSummary(summary: Omit<HostGameSummary, 'createdAt' | 'updatedAt'> & Partial<Pick<HostGameSummary, 'createdAt'>>): Promise<void> {
  const { database, user } = await hostContext();
  const path = `users/${user.uid}/games/${summary.gameCode}`;
  const existing = (await get(ref(database, path))).val() as HostGameSummary | null;
  const now = Date.now();
  const values: Record<string, unknown> = { ...summary, createdAt: existing?.createdAt ?? summary.createdAt ?? now, updatedAt: now };
  if (summary.templateId === undefined) delete values.templateId;
  await update(ref(database, path), values);
}

export async function deleteHostGame(gameCode: string): Promise<void> {
  const { database, user } = await hostContext();
  await remove(ref(database, `games/${gameCode}`));
  await remove(ref(database, `users/${user.uid}/games/${gameCode}`));
}
