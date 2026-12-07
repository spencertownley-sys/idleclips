import { createRng } from '../rng';
import { pushLog, res, setFlag, sys } from '../state';
import type { GameState, SystemModule } from '../types';

export interface FlavorConfig {
  id?: string;
  /** Ambient lines per act, posted to the log now and then. */
  lines: Record<number, string[]>;
  /** Seconds between ambient lines, `[min, max]`. */
  every: [number, number];
  /** Seconds before the first ambient line. */
  firstAfter: number;
  /** One-off lines when a resource first reaches each amount. */
  milestones: { resource: string; at: number; text: string }[];
}

interface FlavorSlice {
  next: number;
  /** Lines already used in the current act, so none repeats until all have been seen. */
  used: number[];
  act: number;
  seed: number;
}

/**
 * Flavour: an occasional in-world line in the log, and a line the first time the headline passes
 * each milestone. Cosmetic: it writes only the log and its own flags, and draws from its own seeded
 * stream so it never shifts the game's random rolls.
 */
export function flavor(config: FlavorConfig): SystemModule {
  const id = config.id ?? 'flavor';
  const slice = (s: GameState) =>
    sys<FlavorSlice>(s, id, () => ({
      next: config.firstAfter,
      used: [],
      act: s.act,
      seed: (s.seed ^ 0x2545f491) | 0,
    }));
  return {
    id,
    init(s) {
      slice(s);
    },
    step(s, _dt, ctx) {
      const st = slice(s);
      for (let i = 0; i < config.milestones.length; i++) {
        const m = config.milestones[i];
        const flag = `${id}.m${i}`;
        if (!s.flags[flag] && res(s, m.resource).gte(m.at)) {
          setFlag(s, flag);
          pushLog(s, ctx.bus, m.text, 'story');
        }
      }
      if (st.act !== s.act) {
        st.act = s.act;
        st.used = [];
      }
      if (s.time < st.next) return;
      const rng = createRng(
        () => st.seed,
        (v) => {
          st.seed = v;
        },
      );
      st.next = s.time + rng.range(config.every[0], config.every[1]);
      const pool = config.lines[s.act] ?? [];
      if (pool.length === 0) return;
      if (st.used.length >= pool.length) st.used = [];
      const free = pool.map((_, i) => i).filter((i) => !st.used.includes(i));
      const pick = free[rng.int(0, free.length - 1)];
      st.used.push(pick);
      pushLog(s, ctx.bus, pool[pick], 'story');
    },
  };
}
