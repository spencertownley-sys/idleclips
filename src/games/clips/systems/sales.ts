import { D } from '../../../engine/decimal';
import { addRes, addStat, res, setFlag, sys } from '../../../engine/state';
import type { GameState, SystemModule } from '../../../engine/types';
import { B, clickAmount, demand, salesPerSecond } from '../balance';

export interface SalesSlice {
  price: number;
  /** This second's sales jitter, 0.9 to 1.1. */
  jitter: number;
  clock: number;
  /** Clips sold and dollars earned during the current second. */
  soldAcc: number;
  revenueAcc: number;
  /** Totals for the last full second, for readouts and the scene. */
  rate: number;
  revenue: number;
}

export const SALES = 'sales';

export function salesSlice(s: GameState): SalesSlice {
  return sys<SalesSlice>(s, SALES, () => ({
    price: B.start.price,
    jitter: 1,
    clock: 0,
    soldAcc: 0,
    revenueAcc: 0,
    rate: 0,
    revenue: 0,
  }));
}

export function currentDemand(s: GameState): number {
  return demand(s, salesSlice(s).price);
}

/** Act 1 pricing and sales: stock is sold for cash at a rate set by demand. */
export function sales(): SystemModule {
  return {
    id: SALES,
    init(s) {
      salesSlice(s);
    },
    step(s, dt, ctx) {
      if (s.act !== 1) return;
      const st = salesSlice(s);
      st.clock += dt;
      if (st.clock >= 1) {
        st.clock -= 1;
        st.jitter = 1 + ctx.rng.range(-B.sales.jitter, B.sales.jitter);
        st.rate = st.soldAcc;
        st.revenue = st.revenueAcc;
        st.soldAcc = 0;
        st.revenueAcc = 0;
      }
      const stock = res(s, 'stock');
      if (stock.lte(0)) return;
      const wanted = salesPerSecond(currentDemand(s)) * st.jitter * dt;
      const sold = Math.min(stock.toNumber(), wanted);
      if (sold <= 0) return;
      const left = stock.sub(sold);
      s.resources.stock = left.lt(1e-9) ? D(0) : left;
      addRes(s, 'cash', sold * st.price);
      addStat(s, 'sold', sold);
      st.soldAcc += sold;
      st.revenueAcc += sold * st.price;
      setFlag(s, 'sales.first');
      if (st.price <= B.price.min + 1e-9) setFlag(s, 'ach.penny');
      if (st.price >= B.achievements.luxuryPrice - 1e-9) setFlag(s, 'ach.luxury');
    },
    handle(s, action) {
      if (action.type !== 'setValue' || action.id !== 'price') return undefined;
      if (s.act !== 1 || !Number.isFinite(action.value)) return { ok: false, reason: 'invalid' };
      const cents = Math.round(action.value / B.price.step);
      salesSlice(s).price = Math.max(B.price.min, Math.min(B.price.max, cents * B.price.step));
      return { ok: true };
    },
    snapshot(s, out) {
      const st = salesSlice(s);
      out.values['click.amount'] = clickAmount(s);
      if (s.act !== 1) return;
      const d = currentDemand(s);
      out.values.price = st.price;
      out.values.demand = (d * B.demand.shownScale) / 100;
      out.values.revenue = st.revenue;
      // Net stock change: production (already written by generators) minus what demand takes.
      const stock = out.resources.stock;
      if (stock) {
        const production = D(stock.rate);
        const potential = salesPerSecond(d);
        const selling = res(s, 'stock').gt(potential) ? D(potential) : D(potential).min(production);
        stock.rate = production.sub(selling).toString();
        const cash = out.resources.cash;
        if (cash) cash.rate = selling.mul(st.price).toString();
      }
    },
  };
}
