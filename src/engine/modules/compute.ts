import { D, Decimal, type DecimalSource } from '../decimal';
import { addRes, count, pushLog, res, setFlag, sys } from '../state';
import type { GameState, SystemModule } from '../types';

export interface ComputeConfig {
  id?: string;
  /** Resource ids. */
  trust: string;
  cycles: string;
  insight: string;
  /** Lifetime counter that earns trust at thresholds. */
  lifetime: string;
  /** Keys in `counts`. */
  cores: string;
  memory: string;
  /** Cycle capacity per memory, perks applied. */
  capacityPerMemory(s: GameState): number;
  /** Cycles per second per core, with every multiplier applied (perks, seasons). */
  regenPerCore(s: GameState): number;
  /** Seconds above capacity before overflow starts to decay. */
  overflowGrace: number;
  /** Fraction of the overflow lost per second after the grace period. */
  overflowDecay: number;
  insightEnabled(s: GameState): boolean;
  /** Insight per second while cycles are at capacity. */
  insightRate(s: GameState): number;
  /** The lifetime amount that earns trust point number `index` (0-based). */
  threshold(index: number, s: GameState): DecimalSource;
  /** Whether lifetime thresholds still pay out (Act 1 only). */
  thresholdsActive(s: GameState): boolean;
  /** Points that can be spent on cores or memory right now. */
  unspent(s: GameState): number;
  /** Called after a point is allocated, for currencies that are consumed. */
  onAllocate?(s: GameState): void;
  /** Whether the module is running at all (panel revealed). */
  active(s: GameState): boolean;
  /** Log line for a trust gain. */
  trustLine?(total: number): string;
}

export interface ComputeSlice {
  /** Thresholds passed so far. */
  thresholds: number;
  /** Seconds spent above capacity. */
  over: number;
}

export function cycleCapacity(config: ComputeConfig, s: GameState): number {
  return count(s, config.memory) * config.capacityPerMemory(s);
}

/** Trust, cores, memory, cycles and insight. */
export function compute(config: ComputeConfig): SystemModule {
  const id = config.id ?? 'compute';
  const slice = (s: GameState) => sys<ComputeSlice>(s, id, () => ({ thresholds: 0, over: 0 }));
  const fullFlag = `${id}.full`;

  return {
    id,
    init(s) {
      slice(s);
    },
    step(s, dt, ctx) {
      const st = slice(s);

      if (config.thresholdsActive(s)) {
        const lifetime = res(s, config.lifetime);
        let guard = 0;
        while (guard++ < 500 && lifetime.gte(config.threshold(st.thresholds, s))) {
          st.thresholds += 1;
          addRes(s, config.trust, 1);
          const total = res(s, config.trust).toNumber();
          pushLog(s, ctx.bus, config.trustLine ? config.trustLine(total) : `+1 (${total})`, 'good');
        }
      }

      if (!config.active(s)) return;
      const cap = cycleCapacity(config, s);
      const cycles = res(s, config.cycles);
      if (cycles.lt(cap)) {
        st.over = 0;
        const regen = config.regenPerCore(s) * count(s, config.cores) * dt;
        s.resources[config.cycles] = Decimal.min(cap, cycles.add(regen));
      } else if (cycles.gt(cap)) {
        st.over += dt;
        if (st.over > config.overflowGrace) {
          const excess = cycles.sub(cap).mul(Math.exp(-config.overflowDecay * dt));
          s.resources[config.cycles] = excess.lt(0.5) ? D(cap) : excess.add(cap);
        }
      } else {
        st.over = 0;
      }

      if (res(s, config.cycles).gte(cap) && cap > 0) {
        setFlag(s, fullFlag);
        if (config.insightEnabled(s)) addRes(s, config.insight, config.insightRate(s) * dt);
      }
    },
    handle(s, action) {
      if (action.type !== 'allocate') return undefined;
      if (action.stat !== config.cores && action.stat !== config.memory) return undefined;
      if (action.delta !== 1 || !config.active(s)) return { ok: false, reason: 'invalid' };
      if (config.unspent(s) < 1) return { ok: false, reason: 'cannot_afford' };
      s.counts[action.stat] = count(s, action.stat) + 1;
      config.onAllocate?.(s);
      return { ok: true };
    },
    snapshot(s, out) {
      const cap = cycleCapacity(config, s);
      const cycles = res(s, config.cycles);
      const active = config.active(s);
      const atCap = cycles.gte(cap) && cap > 0;
      const entry = out.resources[config.cycles];
      if (entry) {
        entry.cap = String(cap);
        if (active && !atCap) {
          entry.rate = String(config.regenPerCore(s) * count(s, config.cores));
        }
      }
      const insight = out.resources[config.insight];
      if (insight && active && atCap && config.insightEnabled(s)) {
        insight.rate = String(config.insightRate(s));
      }
      out.values[config.cores] = count(s, config.cores);
      out.values[config.memory] = count(s, config.memory);
      out.values[`${id}.unspent`] = active ? Math.max(0, config.unspent(s)) : 0;
      out.values[`${id}.fill`] = cap > 0 ? Math.max(0, Math.min(1, cycles.div(cap).toNumber())) : 0;
      out.values[`${id}.over`] = cap > 0 ? Math.max(0, cycles.sub(cap).div(cap).toNumber()) : 0;
      out.panels[`${id}.insight`] = active && config.insightEnabled(s);
    },
  };
}
