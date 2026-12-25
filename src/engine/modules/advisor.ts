import type { GameState, SystemModule } from '../types';

/** One piece of advice. The first one in the current act whose `when` holds is shown. */
export interface TipDef {
  id: string;
  acts: number[];
  when(s: GameState): boolean;
  /** What to do, and why. */
  text: string;
  /** `warn` for something going wrong, `info` for something worth doing. */
  tone: 'warn' | 'info';
}

export interface AdvisorConfig {
  id?: string;
  tips: TipDef[];
}

export interface AdviceView {
  id: string;
  text: string;
  tone: TipDef['tone'];
}

/** Read-only: it never changes state, so it cannot affect balance or saves. */
export function advisor(config: AdvisorConfig): SystemModule {
  const id = config.id ?? 'advisor';
  return {
    id,
    init() {},
    step() {},
    snapshot(s, out) {
      const tip = config.tips.find((t) => t.acts.includes(s.act) && t.when(s));
      const view: AdviceView | null = tip ? { id: tip.id, text: tip.text, tone: tip.tone } : null;
      out.minigames[id] = view;
    },
  };
}
