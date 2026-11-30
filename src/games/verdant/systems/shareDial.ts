import { D } from '../../../engine/decimal';
import { addRes, addStat, res, sys } from '../../../engine/state';
import type { GameState, SystemModule } from '../../../engine/types';
import { B, canopyMult, need, suppliesPerShared } from '../balance';

export const DIAL = 'share';

export interface DialSlice {
  /** Percent shared, 0..100. */
  dial: number;
  /** Shared and earned over the last full second, for readouts. */
  sharedAcc: number;
  shared: number;
  suppliesAcc: number;
  supplies: number;
  plantedAcc: number;
  planted: number;
  clock: number;
}

export function dialSlice(s: GameState): DialSlice {
  return sys<DialSlice>(s, DIAL, () => ({
    dial: B.start.dial,
    sharedAcc: 0,
    shared: 0,
    suppliesAcc: 0,
    supplies: 0,
    plantedAcc: 0,
    planted: 0,
    clock: 0,
  }));
}

/**
 * Splits `leaving` sprouts by the dial. Shared sprouts are capped by Need (`needPerSecond * dt`);
 * the excess stays in the nursery. Planted sprouts grow the canopy. Pure, for the simulator.
 */
export function splitNursery(leaving: number, dial: number, needThisStep: number) {
  const share = Math.min(leaving * (dial / 100), needThisStep);
  const plant = leaving * (1 - dial / 100);
  return { share, plant, stay: Math.max(0, leaving - share - plant) };
}

/** §3.2 Share or plant: every sprout in the nursery is shared (for supplies) or planted. */
export function shareDial(): SystemModule {
  return {
    id: DIAL,
    init(s) {
      dialSlice(s);
    },
    step(s, dt) {
      if (s.act !== 1) return;
      const st = dialSlice(s);
      st.clock += dt;
      if (st.clock >= 1) {
        st.clock -= 1;
        st.shared = st.sharedAcc;
        st.supplies = st.suppliesAcc;
        st.planted = st.plantedAcc;
        st.sharedAcc = 0;
        st.suppliesAcc = 0;
        st.plantedAcc = 0;
      }
      const nursery = res(s, 'nursery').toNumber();
      if (nursery <= 0) return;
      const { share, plant, stay } = splitNursery(nursery, st.dial, need(s) * dt);
      s.resources.nursery = D(stay < 1e-9 ? 0 : stay);
      if (plant > 0) addRes(s, 'canopy', plant);
      if (share > 0) {
        const earned = share * suppliesPerShared(s);
        addRes(s, 'supplies', earned);
        addStat(s, 'shared', share);
        st.sharedAcc += share;
        st.suppliesAcc += earned;
      }
      st.plantedAcc += plant;
    },
    handle(s, action) {
      if (action.type !== 'setValue' || action.id !== 'dial') return undefined;
      if (s.act !== 1 || !Number.isFinite(action.value)) return { ok: false, reason: 'invalid' };
      dialSlice(s).dial = Math.max(0, Math.min(100, Math.round(action.value)));
      return { ok: true };
    },
    snapshot(s, out) {
      if (s.act !== 1) return;
      const st = dialSlice(s);
      const n = need(s);
      out.values.dial = st.dial;
      out.values.need = n;
      // Projections at the current setting: supplies per minute and growth in five minutes.
      const leaving = Math.max(st.shared + st.planted, 0);
      const share = Math.min(leaving * (st.dial / 100), n);
      out.values['dial.supplies'] = share * suppliesPerShared(s) * 60;
      const canopy = res(s, 'canopy').toNumber() + leaving * (1 - st.dial / 100) * 300;
      out.values['dial.growth'] = 1 + Math.log10(1 + Math.max(0, canopy)) / B.canopy.divisor;
      out.values['dial.growthNow'] = canopyMult(s);
      const supplies = out.resources.supplies;
      if (supplies) supplies.rate = String(st.supplies);
    },
  };
}
