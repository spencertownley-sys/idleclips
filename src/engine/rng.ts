import type { Rng } from './types';

/** One mulberry32 step. Returns the next state and a uniform value in [0, 1). */
export function mulberry32(state: number): { state: number; value: number } {
  const a = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return { state: a, value: ((t ^ (t >>> 14)) >>> 0) / 4294967296 };
}

/** A seeded PRNG whose state lives wherever `get`/`set` point (normally `GameState.seed`). */
export function createRng(get: () => number, set: (state: number) => void): Rng {
  const next = (): number => {
    const r = mulberry32(get());
    set(r.state);
    return r.value;
  };
  return {
    next,
    range: (min, max) => min + next() * (max - min),
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    chance: (p) => next() < p,
  };
}

/** A self-contained PRNG for cosmetic use (scenes) and tests. */
export function createSeededRng(seed: number): Rng {
  let state = seed | 0;
  return createRng(
    () => state,
    (v) => {
      state = v;
    },
  );
}
