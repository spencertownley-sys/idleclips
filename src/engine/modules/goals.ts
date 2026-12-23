import type { GameState, SystemModule } from '../types';

/** One step on the road through a game: what to aim for next, and how far along it is. */
export interface GoalDef {
  id: string;
  /** Acts this goal belongs to. */
  acts: number[];
  /** "Open Compute", "Earn 5 trust". */
  text: string | ((s: GameState) => string);
  /** What the goal is measured in, for the readout ("clips", "trust"). */
  unit?: string | ((s: GameState) => string);
  /** Progress as `[have, need]`. Shown as "have / need" and a bar. */
  progress(s: GameState): [number, number];
  /** Finished once this is true (it may run ahead of `progress`). */
  done(s: GameState): boolean;
  /** How to get there, shown behind the goal's "?" button. */
  hint?: string;
}

export interface GoalsConfig {
  id?: string;
  goals: GoalDef[];
}

/** What the UI shows: the first unfinished goal of the current act, or null. */
export interface GoalView {
  id: string;
  text: string;
  unit: string;
  have: number;
  need: number;
  fraction: number;
  hint: string;
}

/**
 * Goals: an ordered list per pack. The first one in the current act that is not done is "next".
 * Read-only: it never changes state, so it cannot affect balance or saves.
 */
export function goals(
  config: GoalsConfig,
): SystemModule & { current(s: GameState): GoalView | null } {
  const id = config.id ?? 'goals';
  function current(s: GameState): GoalView | null {
    for (const g of config.goals) {
      if (!g.acts.includes(s.act) || g.done(s)) continue;
      const [have, need] = g.progress(s);
      const safeNeed = need > 0 && Number.isFinite(need) ? need : 1;
      return {
        id: g.id,
        text: typeof g.text === 'function' ? g.text(s) : g.text,
        unit: (typeof g.unit === 'function' ? g.unit(s) : g.unit) ?? '',
        have: Number.isFinite(have) ? have : 0,
        need: safeNeed,
        fraction: Math.max(0, Math.min(1, have / safeNeed)),
        hint: g.hint ?? '',
      };
    }
    return null;
  }
  return {
    id,
    init() {},
    step() {},
    snapshot(s, out) {
      out.minigames[id] = current(s);
    },
    current,
  };
}
