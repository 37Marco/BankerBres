import type { RandomState } from './types';

const UINT32_RANGE = 4_294_967_296;

export function hashSeed(seed: string | number): number {
  if (typeof seed === 'number') {
    return (Number.isFinite(seed) ? seed : 1) >>> 0 || 1;
  }
  let hash = 2_166_136_261;
  for (let index = 0; index < seed.length; index += 1) {
    hash ^= seed.charCodeAt(index);
    hash = Math.imul(hash, 16_777_619);
  }
  return hash >>> 0 || 1;
}

export function createRandomState(seed: string | number): RandomState {
  const numericSeed = hashSeed(seed);
  return { seed: numericSeed, state: numericSeed, draws: 0 };
}

/** Mulberry32; jeder Draw liefert zugleich den persistierbaren Folgezustand. */
export function nextRandom(random: RandomState): { readonly value: number; readonly random: RandomState } {
  const state = (random.state + 0x6d2b79f5) >>> 0;
  let value = state;
  value = Math.imul(value ^ (value >>> 15), value | 1);
  value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
  value = (value ^ (value >>> 14)) >>> 0;
  return {
    value: value / UINT32_RANGE,
    random: { ...random, state, draws: random.draws + 1 },
  };
}

export function randomIndex(random: RandomState, length: number): { readonly index: number; readonly draw: number; readonly random: RandomState } {
  if (!Number.isInteger(length) || length <= 0) {
    throw new RangeError('Die Auswahlmenge muss mindestens ein Element enthalten.');
  }
  const next = nextRandom(random);
  return { index: Math.min(length - 1, Math.floor(next.value * length)), draw: next.value, random: next.random };
}
