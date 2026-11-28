import { D } from '../decimal';
import { addStat, res, setFlag, sys } from '../state';
import type { GameState, SystemModule } from '../types';

export interface PowerConfig {
  id?: string;
  /** Total supply right now, in power units. */
  supply(s: GameState): number;
  /** Total demand right now. */
  demand(s: GameState): number;
  /** Storage capacity, in unit-seconds. */
  capacity(s: GameState): number;
  /** Resource holding the stored charge. */
  charge: string;
  /** Whether performance climbs while fully powered. */
  flywheel(s: GameState): boolean;
  /** Fraction added to performance per second while at 100%. */
  flywheelRate: number;
  enabled(s: GameState): boolean;
  /** Stat that counts seconds spent at full performance in a row. */
  fullStat: string;
  /** Flag set when performance drops below `brownoutBelow`. */
  brownoutFlag: string;
  brownoutBelow: number;
}

export interface PowerSlice {
  /** 1 when demand is covered; `supply / demand` in a shortfall. */
  performance: number;
  /** Extra performance built up by the flywheel. */
  boost: number;
  /** Seconds at full performance without a break. */
  streak: number;
}

/** Supply, demand, storage and the resulting performance multiplier. */
export function power(config: PowerConfig): SystemModule & { performance(s: GameState): number } {
  const id = config.id ?? 'power';
  const slice = (s: GameState) =>
    sys<PowerSlice>(s, id, () => ({ performance: 1, boost: 0, streak: 0 }));
  return {
    id,
    performance(s) {
      if (!config.enabled(s)) return 1;
      const st = slice(s);
      return st.performance + st.boost;
    },
    init(s) {
      slice(s);
    },
    step(s, dt) {
      if (!config.enabled(s)) return;
      const st = slice(s);
      const supply = config.supply(s);
      const demand = config.demand(s);
      const capacity = config.capacity(s);
      let stored = res(s, config.charge).toNumber();
      if (supply >= demand) {
        stored = Math.min(capacity, stored + (supply - demand) * dt);
        st.performance = 1;
      } else {
        const drain = (demand - supply) * dt;
        if (stored >= drain) {
          stored -= drain;
          st.performance = 1;
        } else {
          stored = 0;
          st.performance = demand > 0 ? supply / demand : 1;
        }
      }
      s.resources[config.charge] = D(Math.min(stored, Math.max(capacity, 0)));
      if (st.performance >= 1) {
        st.streak += dt;
        if (demand > 0) addStat(s, config.fullStat, dt);
        if (config.flywheel(s) && demand > 0) st.boost += config.flywheelRate * dt;
      } else {
        st.streak = 0;
        st.boost = 0;
        s.stats[config.fullStat] = D(0);
        if (st.performance < config.brownoutBelow) setFlag(s, config.brownoutFlag);
      }
    },
    snapshot(s, out) {
      if (!config.enabled(s)) return;
      const st = slice(s);
      const capacity = config.capacity(s);
      out.values[`${id}.supply`] = config.supply(s);
      out.values[`${id}.demand`] = config.demand(s);
      out.values[`${id}.performance`] = st.performance + st.boost;
      out.values[`${id}.fill`] = Math.min(1, st.performance);
      out.values[`${id}.stored`] = capacity > 0 ? res(s, config.charge).toNumber() / capacity : 0;
      const charge = out.resources[config.charge];
      if (charge) charge.cap = String(capacity);
    },
  };
}
