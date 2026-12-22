import { D } from '../decimal';
import { createRng } from '../rng';
import { addRes, pushLog, res, stat, sys } from '../state';
import type { GameState, SystemModule } from '../types';

/**
 * Timed opportunities: every few minutes an optional challenge appears ("sell 300 more clips in
 * 60 s") with a reward fixed when it starts. Two kinds:
 *  - `pace`: grow a counter `factor` times faster than its own recent rate, for `duration`.
 *  - `count`: add `amount` to a counter within `duration` (e.g. clicks by hand).
 * Counters are resources or lifetime stats. Randomness goes through the seeded RNG.
 */
export interface OpportunityDef {
  id: string;
  /** Short title: "Rush order". */
  title: string;
  /** Sentence with `{n}` for the target and `{s}` for the seconds: "Sell {n} more clips in {s} s." */
  text: string;
  acts: number[];
  /** Can it be offered right now (beyond its act)? */
  available?(s: GameState): boolean;
  kind: 'pace' | 'count';
  /** What is measured. */
  counter: { stat?: string; resource?: string };
  /** `pace`: how many times the recent rate. `count`: the amount itself. */
  factor: number;
  /** The smallest target a `pace` challenge sets. */
  minimum?: number;
  duration: number;
  /** The reward, worked out when the challenge starts. */
  reward(s: GameState, target: number): { resource: string; amount: number; text: string };
}

export interface OpportunitiesConfig {
  id?: string;
  defs: OpportunityDef[];
  /** Seconds before the first one. */
  firstAfter: number;
  /** Seconds between one ending and the next starting, `[min, max]`. */
  gap: [number, number];
  enabled(s: GameState): boolean;
  lines?: {
    won?(title: string, reward: string): string;
    missed?(title: string): string;
  };
}

interface Active {
  defId: string;
  started: number;
  base: number;
  target: number;
  reward: { resource: string; amount: number; text: string };
}

export interface OpportunitiesSlice {
  next: number;
  active: Active | null;
  won: number;
  missed: number;
  /** Counter samples, one a second, for pace targets: `[time, value]` per counter key. */
  samples: Record<string, [number, number][]>;
  sampleClock: number;
  /**
   * This module's own PRNG state, seeded from the game seed when it starts. Kept apart from the
   * game's stream so offering challenges never shifts any other random roll.
   */
  seed: number;
}

export interface OpportunityView {
  /** Changes each time a new one starts (for "something new" detection). */
  key: string;
  title: string;
  text: string;
  have: number;
  need: number;
  fraction: number;
  left: number;
  reward: string;
}

const SAMPLE_WINDOW = 20;

function keyOf(def: OpportunityDef): string {
  return def.counter.stat ? `stat:${def.counter.stat}` : `res:${def.counter.resource ?? ''}`;
}

function read(s: GameState, def: OpportunityDef): number {
  const v = def.counter.stat ? stat(s, def.counter.stat) : res(s, def.counter.resource ?? '');
  const n = v.toNumber();
  return Number.isFinite(n) ? n : Number.MAX_VALUE;
}

export function opportunities(config: OpportunitiesConfig): SystemModule {
  const id = config.id ?? 'opportunities';
  const slice = (s: GameState) =>
    sys<OpportunitiesSlice>(s, id, () => ({
      next: config.firstAfter,
      active: null,
      won: 0,
      missed: 0,
      samples: {},
      sampleClock: 0,
      seed: (s.seed ^ 0x5bd1e995) | 0,
    }));

  const pace = (st: OpportunitiesSlice, key: string): number => {
    const list = st.samples[key];
    if (!list || list.length < 2) return 0;
    const [t0, v0] = list[0];
    const [t1, v1] = list[list.length - 1];
    return t1 > t0 ? Math.max(0, (v1 - v0) / (t1 - t0)) : 0;
  };

  return {
    id,
    init(s) {
      slice(s);
    },
    step(s, dt, ctx) {
      const st = slice(s);
      const rng = createRng(
        () => st.seed,
        (v) => {
          st.seed = v;
        },
      );
      // Sample every counter once a second so pace targets follow the player's own speed.
      st.sampleClock += dt;
      if (st.sampleClock >= 1) {
        st.sampleClock -= 1;
        const keys = new Set<string>();
        for (const def of config.defs) {
          const key = keyOf(def);
          if (keys.has(key) || def.kind !== 'pace') continue;
          keys.add(key);
          const list = (st.samples[key] ??= []);
          list.push([s.time, read(s, def)]);
          while (list.length > SAMPLE_WINDOW + 1) list.shift();
        }
      }

      const active = st.active;
      if (active) {
        const def = config.defs.find((d) => d.id === active.defId);
        if (!def || !def.acts.includes(s.act)) {
          st.active = null;
          st.next = s.time + rng.range(config.gap[0], config.gap[1]);
          return;
        }
        const have = read(s, def) - active.base;
        if (have >= active.target) {
          addRes(s, active.reward.resource, D(active.reward.amount));
          st.won += 1;
          st.active = null;
          st.next = s.time + rng.range(config.gap[0], config.gap[1]);
          pushLog(
            s,
            ctx.bus,
            config.lines?.won?.(def.title, active.reward.text) ??
              `${def.title} done: ${active.reward.text}`,
            'good',
          );
        } else if (s.time - active.started >= def.duration) {
          st.missed += 1;
          st.active = null;
          st.next = s.time + rng.range(config.gap[0], config.gap[1]);
          pushLog(s, ctx.bus, config.lines?.missed?.(def.title) ?? `${def.title}: missed`, 'info');
        }
        return;
      }

      if (s.time < st.next || !config.enabled(s)) return;
      const eligible = config.defs.filter(
        (d) => d.acts.includes(s.act) && (d.available ? d.available(s) : true),
      );
      if (eligible.length === 0) {
        st.next = s.time + 10;
        return;
      }
      const def = eligible[rng.int(0, eligible.length - 1)];
      const target =
        def.kind === 'count'
          ? def.factor
          : Math.ceil(Math.max(def.minimum ?? 1, pace(st, keyOf(def)) * def.factor * def.duration));
      st.active = {
        defId: def.id,
        started: s.time,
        base: read(s, def),
        target,
        reward: def.reward(s, target),
      };
      pushLog(s, ctx.bus, `${def.title}: ${fill(def.text, target, def.duration)}`, 'warn');
    },
    snapshot(s, out) {
      const st = slice(s);
      const a = st.active;
      const def = a ? config.defs.find((d) => d.id === a.defId) : undefined;
      if (!a || !def) {
        out.minigames[id] = null;
        out.texts[`${id}.won`] = String(st.won);
        out.texts[`${id}.key`] = '';
        return;
      }
      const have = Math.max(0, read(s, def) - a.base);
      const view: OpportunityView = {
        key: `${a.defId}@${a.started.toFixed(2)}`,
        title: def.title,
        text: fill(def.text, a.target, def.duration),
        have,
        need: a.target,
        fraction: Math.max(0, Math.min(1, have / a.target)),
        left: Math.max(0, def.duration - (s.time - a.started)),
        reward: a.reward.text,
      };
      out.minigames[id] = view;
      out.texts[`${id}.won`] = String(st.won);
      out.texts[`${id}.key`] = view.key;
    },
  };
}

function fill(text: string, n: number, seconds: number): string {
  return text
    .replace('{n}', Math.round(n).toLocaleString('en-US'))
    .replace('{s}', String(Math.round(seconds)));
}
