import { D, Decimal, ZERO, type DecimalSource } from '../decimal';
import { addRes, addStat, res } from '../state';
import type { GameState, SystemModule } from '../types';

export interface ChainStage {
  id: string;
  /** Resource consumed, one unit per unit made. */
  from: string;
  /** Resources that each receive what the stage makes. */
  to: string[];
  /** Lifetime counter of everything this stage has processed. */
  stat?: string;
  /** Number of buildings. May be astronomically large; precision does not matter there. */
  count(s: GameState): number;
  /** Output per building per second, with every multiplier applied. */
  rate(s: GameState): DecimalSource;
  enabled?(s: GameState): boolean;
}

export interface ChainConfig {
  id?: string;
  /** Converter stages in flow order (matter to ore, ore to wire, wire to clips). */
  stages: ChainStage[];
  /** Multiplies every stage (power performance, pauses, seasons). Defaults to 1. */
  multiplier?(s: GameState): DecimalSource;
  enabled(s: GameState): boolean;
}

export function stageRate(s: GameState, stage: ChainStage, mult: DecimalSource): Decimal {
  if (stage.enabled && !stage.enabled(s)) return ZERO;
  const n = stage.count(s);
  if (!(n > 0)) return ZERO;
  return D(stage.rate(s)).mul(n).mul(mult);
}

/** A converter chain with buildings at each stage. */
export function chain(config: ChainConfig): SystemModule {
  const id = config.id ?? 'chain';
  return {
    id,
    init() {},
    step(s, dt) {
      if (!config.enabled(s)) return;
      const mult = config.multiplier ? config.multiplier(s) : 1;
      for (const stage of config.stages) {
        const have = res(s, stage.from);
        if (have.lte(0)) continue;
        const made = Decimal.min(have, stageRate(s, stage, mult).mul(dt));
        if (made.lte(0)) continue;
        const left = have.sub(made);
        // Clear float dust so "no matter left" can become exactly true.
        s.resources[stage.from] = left.lt(have.mul(1e-12)) || left.lt(1e-6) ? ZERO : left;
        for (const out of stage.to) addRes(s, out, made);
        if (stage.stat) addStat(s, stage.stat, made);
      }
    },
    snapshot(s, out) {
      if (!config.enabled(s)) return;
      const mult = config.multiplier ? config.multiplier(s) : 1;
      for (const stage of config.stages) {
        const rate = stageRate(s, stage, mult);
        const limited = res(s, stage.from).lte(0) ? ZERO : rate;
        out.texts[`${id}.${stage.id}.rate`] = rate.toString();
        if (limited.lte(0)) continue;
        for (const o of stage.to) {
          const entry = out.resources[o];
          if (entry) entry.rate = D(entry.rate).add(limited).toString();
        }
        const from = out.resources[stage.from];
        if (from) from.rate = D(from.rate).sub(limited).toString();
      }
    },
  };
}
