import { sys } from '../state';
import type { GameState, StepContext, SystemModule } from '../types';

export interface AchievementsConfig {
  id?: string;
  /** Seconds between checks. */
  interval?: number;
}

/** Runs every unearned achievement check once. */
export function checkAchievements(s: GameState, ctx: StepContext): void {
  let earned = ctx.meta.achievements[ctx.pack.id];
  for (const a of ctx.pack.achievements) {
    if (earned?.[a.id] !== undefined) continue;
    if (!a.check(s, ctx.meta)) continue;
    if (!earned) {
      earned = {};
      ctx.meta.achievements[ctx.pack.id] = earned;
    }
    earned[a.id] = ctx.now();
    ctx.bus.emit('achievement', { id: a.id });
  }
}

/** Checks the pack's achievements and records the ones earned in MetaState. */
export function achievements(config: AchievementsConfig = {}): SystemModule {
  const id = config.id ?? 'achievements';
  const interval = config.interval ?? 0.5;
  const slice = (s: GameState) => sys<{ clock: number }>(s, id, () => ({ clock: 0 }));
  return {
    id,
    init(s) {
      slice(s);
    },
    step(s, dt, ctx) {
      const st = slice(s);
      st.clock += dt;
      if (st.clock < interval) return;
      st.clock = 0;
      checkAchievements(s, ctx);
    },
  };
}
