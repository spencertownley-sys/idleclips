import { D, type DecimalSource } from '../decimal';
import { addRes, count, res, sys } from '../state';
import type { ActionResult, GameState, SystemModule } from '../types';

export interface SupplyConfig {
  id?: string;
  /** Id used by the `buy` action and the snapshot's buyable entry. */
  buyId: string;
  /** Stock that is bought (wire, water). */
  resource: string;
  /** What it is paid with. */
  currency: string;
  /** Units per lot, with upgrades applied. */
  lotSize(s: GameState): DecimalSource;
  basePrice: number;
  /** The base drifts back down to this floor. */
  baseFloor: number;
  /** Added to the base with each lot bought. */
  perLot: number;
  /** Fraction of the base lost per second while no lot was bought recently. */
  decayPerSecond: number;
  /** Seconds without a purchase before the base starts to fall. */
  quietSeconds: number;
  wobbleAmplitude: number;
  wobblePeriod: number;
  /** Multiplies the final price (perks, seasons). Defaults to 1. */
  priceMultiplier?(s: GameState): number;
  /** Whether automatic buying has been unlocked. */
  autoUnlocked?(s: GameState): boolean;
  visible?(s: GameState): boolean;
  /** Button caption for the lot ("1,000 m"). */
  lotLabel?(s: GameState): string;
}

export interface SupplySlice {
  base: number;
  clock: number;
  sinceBuy: number;
  auto: boolean;
}

/** The price of the next lot: `ceil((base + A * sin(t / P)) * multiplier)`, at least 1. */
export function lotPrice(config: SupplyConfig, slice: SupplySlice, s: GameState): number {
  const wobble = config.wobbleAmplitude * Math.sin(slice.clock / config.wobblePeriod);
  const mult = config.priceMultiplier ? config.priceMultiplier(s) : 1;
  return Math.max(0, Math.ceil((slice.base + wobble) * mult - 1e-9));
}

/** An input stock bought in lots, with a wobbling price and an optional auto-buyer. */
export function supply(config: SupplyConfig): SystemModule & {
  price(s: GameState): number;
  buy(s: GameState): ActionResult;
} {
  const id = config.id ?? 'supply';
  const slice = (s: GameState) =>
    sys<SupplySlice>(s, id, () => ({
      base: config.basePrice,
      clock: 0,
      sinceBuy: 1e9,
      auto: true,
    }));

  function buy(s: GameState): ActionResult {
    const st = slice(s);
    const price = lotPrice(config, st, s);
    if (res(s, config.currency).lt(price)) return { ok: false, reason: 'cannot_afford' };
    addRes(s, config.currency, -price);
    addRes(s, config.resource, config.lotSize(s));
    st.base += config.perLot;
    st.sinceBuy = 0;
    s.counts[config.buyId] = count(s, config.buyId) + 1;
    return { ok: true };
  }

  return {
    id,
    price: (s) => lotPrice(config, slice(s), s),
    buy,
    init(s) {
      slice(s);
    },
    step(s, dt) {
      const st = slice(s);
      st.clock += dt;
      st.sinceBuy += dt;
      if (st.base > config.baseFloor && st.sinceBuy >= config.quietSeconds) {
        st.base = Math.max(config.baseFloor, st.base * (1 - config.decayPerSecond * dt));
      }
      if (st.auto && config.autoUnlocked?.(s) && res(s, config.resource).lte(0)) buy(s);
    },
    handle(s, action, ctx) {
      if (action.type === 'buy' && action.id === config.buyId) {
        if (config.visible && !config.visible(s)) return { ok: false, reason: 'locked' };
        const r = buy(s);
        if (r.ok) ctx.bus.emit('bought', { id: config.buyId, amount: 1 });
        return r;
      }
      if (action.type === 'toggle' && action.id === `${config.buyId}.auto`) {
        if (!config.autoUnlocked?.(s)) return { ok: false, reason: 'locked' };
        slice(s).auto = action.on;
        return { ok: true };
      }
      return undefined;
    },
    snapshot(s, out) {
      const st = slice(s);
      const price = lotPrice(config, st, s);
      const have = res(s, config.currency);
      out.buyables[config.buyId] = {
        owned: count(s, config.buyId),
        amount: 1,
        cost: [{ resource: config.currency, amount: String(price) }],
        affordable: have.gte(price),
        progress: price <= 0 ? 1 : Math.max(0, Math.min(1, have.div(price).toNumber())),
        visible: config.visible ? config.visible(s) : true,
        output: config.lotLabel ? config.lotLabel(s) : D(config.lotSize(s)).toString(),
      };
      out.values[`${config.buyId}.price`] = price;
      out.values[`${config.buyId}.auto`] = st.auto ? 1 : 0;
      out.panels[`${config.buyId}.auto`] = !!config.autoUnlocked?.(s);
    },
  };
}
