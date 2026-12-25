import { createRng } from '../rng';
import { addRes, pushLog, res, sys } from '../state';
import type { GameState, SystemModule } from '../types';

/**
 * A click-fast challenge: now and then one is offered; once started, items of different values
 * appear and vanish quickly, and each one caught pays its value times a unit fixed at the start.
 * Clicks arrive as `{ type: 'click', target: '<id>.start' }` and `'<id>:<item>'`.
 */
export interface FrenzyConfig {
  id?: string;
  firstAfter: number;
  /** Seconds between one ending and the next offer, `[min, max]`. */
  gap: [number, number];
  /** Seconds an offer waits to be started. */
  offerSeconds: number;
  duration: number;
  spawnEvery: number;
  lifetime: number;
  values: readonly { value: number; weight: number }[];
  enabled(s: GameState): boolean;
  /** Resource whose recent growth sets what one point of value is worth. */
  measure: string;
  /** Seconds of that growth one point is worth, and the least it can be. */
  unitSeconds: number;
  minimumUnit: number;
  /** Resources a catch adds to. */
  pay(s: GameState): string[];
  lines?: { done?(caught: number, gained: number): string };
}

export interface FrenzyItem {
  id: number;
  value: number;
  /** Position in the play area, 0..1. */
  x: number;
  y: number;
  born: number;
}

export interface FrenzySlice {
  next: number;
  /** Time the current offer lapses, or 0. */
  offerUntil: number;
  run: null | {
    act: number;
    ends: number;
    spawnAt: number;
    unit: number;
    items: FrenzyItem[];
    caught: number;
    gained: number;
  };
  seq: number;
  /** `[time, amount]` of the measured resource, a few seconds apart. */
  samples: [number, number][];
  /** Own PRNG state, so a rush never shifts any other random roll. */
  seed: number;
}

export interface FrenzyView {
  phase: 'offer' | 'run';
  left: number;
  items: { id: number; value: number; x: number; y: number }[];
  caught: number;
  gained: number;
}

const SAMPLE_EVERY = 5;

export function frenzy(config: FrenzyConfig): SystemModule {
  const id = config.id ?? 'frenzy';
  const slice = (s: GameState) =>
    sys<FrenzySlice>(s, id, () => ({
      next: config.firstAfter,
      offerUntil: 0,
      run: null,
      seq: 0,
      samples: [],
      seed: (s.seed ^ 0x2c1b3c6d) | 0,
    }));
  const rngFor = (st: FrenzySlice) =>
    createRng(
      () => st.seed,
      (v) => {
        st.seed = v;
      },
    );
  const amountOf = (s: GameState) => {
    const n = res(s, config.measure).toNumber();
    return Number.isFinite(n) ? n : Number.MAX_VALUE;
  };
  const unitOf = (s: GameState, st: FrenzySlice) => {
    const first = st.samples[0];
    const span = first ? s.time - first[0] : 0;
    const rate = span > 0 ? Math.max(0, (amountOf(s) - first[1]) / span) : 0;
    return Math.ceil(Math.max(config.minimumUnit, rate * config.unitSeconds));
  };
  const schedule = (s: GameState, st: FrenzySlice) => {
    st.next = s.time + rngFor(st).range(config.gap[0], config.gap[1]);
  };

  return {
    id,
    init(s) {
      slice(s);
    },
    step(s, _dt, ctx) {
      const st = slice(s);
      const last = st.samples[st.samples.length - 1];
      if (!last || s.time - last[0] >= SAMPLE_EVERY) {
        st.samples.push([s.time, amountOf(s)]);
        while (st.samples.length > 4) st.samples.shift();
      }
      const run = st.run;
      if (run) {
        if (s.act !== run.act || s.time >= run.ends || !config.enabled(s)) {
          if (run.caught > 0 && config.lines?.done)
            pushLog(s, ctx.bus, config.lines.done(run.caught, run.gained), 'good');
          st.run = null;
          schedule(s, st);
          return;
        }
        run.items = run.items.filter((i) => s.time - i.born < config.lifetime);
        if (s.time >= run.spawnAt) {
          run.spawnAt = s.time + config.spawnEvery;
          const rng = rngFor(st);
          const total = config.values.reduce((a, v) => a + v.weight, 0);
          let roll = rng.range(0, total);
          const pick = config.values.find((v) => (roll -= v.weight) < 0) ?? config.values[0];
          run.items.push({
            id: ++st.seq,
            value: pick.value,
            x: rng.next(),
            y: rng.next(),
            born: s.time,
          });
        }
        return;
      }
      if (st.offerUntil > 0) {
        if (s.time >= st.offerUntil || !config.enabled(s)) {
          st.offerUntil = 0;
          schedule(s, st);
        }
        return;
      }
      if (s.time >= st.next && config.enabled(s)) st.offerUntil = s.time + config.offerSeconds;
    },
    handle(s, action) {
      if (action.type !== 'click') return undefined;
      const start = action.target === `${id}.start`;
      if (!start && !action.target.startsWith(`${id}:`)) return undefined;
      const st = slice(s);
      if (start) {
        if (st.offerUntil <= 0 || !config.enabled(s)) return { ok: false, reason: 'locked' };
        st.offerUntil = 0;
        st.run = {
          act: s.act,
          ends: s.time + config.duration,
          spawnAt: s.time,
          unit: unitOf(s, st),
          items: [],
          caught: 0,
          gained: 0,
        };
        return { ok: true };
      }
      const run = st.run;
      const wanted = Number(action.target.slice(id.length + 1));
      const item = run?.items.find((i) => i.id === wanted);
      if (!run || !item || run.act !== s.act) return { ok: false, reason: 'invalid' };
      const gain = item.value * run.unit;
      for (const r of config.pay(s)) addRes(s, r, gain);
      run.items = run.items.filter((i) => i !== item);
      run.caught += 1;
      run.gained += gain;
      return { ok: true };
    },
    snapshot(s, out) {
      const st = slice(s);
      const run = st.run;
      const view: FrenzyView | null = run
        ? {
            phase: 'run',
            left: Math.max(0, run.ends - s.time),
            items: run.items.map(({ id: n, value, x, y }) => ({ id: n, value, x, y })),
            caught: run.caught,
            gained: run.gained,
          }
        : st.offerUntil > 0
          ? {
              phase: 'offer',
              left: Math.max(0, st.offerUntil - s.time),
              items: [],
              caught: 0,
              gained: 0,
            }
          : null;
      out.minigames[id] = view;
    },
  };
}
