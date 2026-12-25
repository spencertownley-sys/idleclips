import { D, Decimal, ZERO, type DecimalSource } from '../decimal';
import { addRes, addStat, count, res, stat, sys } from '../state';
import type { GameState, SystemModule } from '../types';

export type StatLevels = Record<string, number>;

export interface ProbeStatDef {
  id: string;
  name: string;
  /** One line shown on the designer. */
  effect: string;
  locked?(s: GameState): boolean;
  /** Free levels on top of spent points (perks, boons). */
  bonus?(s: GameState): number;
}

export interface ProbesConfig {
  id?: string;
  /** Resource holding the population alive. */
  population: string;
  /** Resource that drifted probes join. */
  drifted: string;
  stats: ProbeStatDef[];
  launch: { buyId: string; currency: string; cost(s: GameState): DecimalSource };
  trust: {
    buyId: string;
    currency: string;
    /** Price of the next point when `trust` are held. */
    cost(trust: number): number;
    startCap: number;
    capBonus?(s: GameState): number;
  };
  cap: { buyId: string; currency: string; cost: number; step: number };
  /** Matter found per probe per second, and where it goes. */
  explore: {
    rate(s: GameState, lv: StatLevels): DecimalSource;
    into: string;
    total: DecimalSource;
    stat: string;
  };
  /** Fractions of the population per second. */
  replicate(s: GameState, lv: StatLevels): number;
  hazard(s: GameState, lv: StatLevels): number;
  drift(s: GameState, trust: number): number;
  /** Buildings each probe puts down per second, paid for from `currency`. */
  builders: {
    countKey: string;
    rate(s: GameState, lv: StatLevels): number;
    cost: DecimalSource;
    currency: string;
  }[];
  /** Independent growth of the enemy population per second. */
  enemyGrowth?(s: GameState, alive: Decimal): DecimalSource;
  /** Resource the enemy grows into. Defaults to `drifted` (drift and enemy are one population). */
  enemy?: string;
  lostStats: { hazard: string; drift: string; battle: string };
  /** The most the enemy can number for a population this size; any excess scatters. */
  enemyLimit?(s: GameState, alive: Decimal): DecimalSource;
  /** A purchase that destroys a share of the enemy. */
  purge?: { buyId: string; currency: string; cost(s: GameState): DecimalSource; fraction: number };
  unlocked(s: GameState): boolean;
}

export interface ProbesSlice {
  trust: number;
  capBought: number;
  points: Record<string, number>;
}

export interface ProbesView {
  unlocked: boolean;
  alive: string;
  drifted: string;
  stats: {
    id: string;
    name: string;
    effect: string;
    points: number;
    bonus: number;
    locked: boolean;
  }[];
  used: number;
  trust: number;
  cap: number;
  lost: { hazard: string; drift: string; battle: string };
  explored: number;
}

/** A self-replicating population with a point-buy design, hazards and drift. */
export function probes(config: ProbesConfig): SystemModule & {
  levels(s: GameState): StatLevels;
  trust(s: GameState): number;
  cap(s: GameState): number;
  /** Price of the next trust point. */
  cost(s: GameState): number;
} {
  const id = config.id ?? 'probes';
  const slice = (s: GameState) =>
    sys<ProbesSlice>(s, id, () => ({ trust: 0, capBought: 0, points: {} }));
  const capOf = (s: GameState) =>
    config.trust.startCap +
    slice(s).capBought * config.cap.step +
    (config.trust.capBonus ? config.trust.capBonus(s) : 0);
  const used = (st: ProbesSlice) => Object.values(st.points).reduce((a, b) => a + b, 0);

  function levels(s: GameState): StatLevels {
    const st = slice(s);
    const lv: StatLevels = {};
    for (const def of config.stats) {
      const locked = def.locked ? def.locked(s) : false;
      lv[def.id] = locked ? 0 : (st.points[def.id] ?? 0) + (def.bonus ? def.bonus(s) : 0);
    }
    return lv;
  }

  /** Pays for up to `wanted` units at `cost` each; returns how many were afforded. */
  function afford(s: GameState, currency: string, cost: Decimal, wanted: Decimal): Decimal {
    if (wanted.lte(0)) return ZERO;
    const have = res(s, currency);
    const n = Decimal.min(wanted, have.div(cost));
    if (n.lte(0)) return ZERO;
    s.resources[currency] = Decimal.max(0, have.sub(n.mul(cost)));
    return n;
  }

  function limitEnemy(s: GameState): void {
    if (!config.enemyLimit) return;
    const enemy = config.enemy ?? config.drifted;
    const limit = D(config.enemyLimit(s, res(s, config.population)));
    if (res(s, enemy).gt(limit)) s.resources[enemy] = limit;
  }

  return {
    id,
    levels,
    trust: (s) => slice(s).trust,
    cap: capOf,
    cost: (s) => config.trust.cost(slice(s).trust),
    init(s) {
      slice(s);
    },
    step(s, dt) {
      if (!config.unlocked(s)) return;
      const st = slice(s);
      let n = res(s, config.population);
      limitEnemy(s);
      if (config.enemyGrowth)
        addRes(s, config.enemy ?? config.drifted, D(config.enemyGrowth(s, n)).mul(dt));
      if (n.lte(0)) return;
      const lv = levels(s);

      // Rates are fractions of a huge population: integrate with exp, keep fractions.
      const born = afford(
        s,
        config.launch.currency,
        D(config.launch.cost(s)),
        n.mul(Math.expm1(config.replicate(s, lv) * dt)),
      );
      const toHazard = n.mul(-Math.expm1(-config.hazard(s, lv) * dt));
      const toDrift = n.mul(-Math.expm1(-config.drift(s, st.trust) * dt));
      n = Decimal.max(0, n.add(born).sub(toHazard).sub(toDrift));
      s.resources[config.population] = n;
      addRes(s, config.drifted, toDrift);
      limitEnemy(s);
      addStat(s, config.lostStats.hazard, toHazard);
      addStat(s, config.lostStats.drift, toDrift);

      const left = D(config.explore.total).sub(stat(s, config.explore.stat));
      if (left.gt(0)) {
        const found = Decimal.min(left, n.mul(config.explore.rate(s, lv)).mul(dt));
        if (found.gt(0)) {
          addRes(s, config.explore.into, found);
          addStat(s, config.explore.stat, found);
        }
      }

      for (const b of config.builders) {
        const built = afford(s, b.currency, D(b.cost), n.mul(b.rate(s, lv) * dt));
        if (built.gt(0))
          s.counts[b.countKey] = count(s, b.countKey) + Math.min(built.toNumber(), 1e300);
      }
    },
    handle(s, action) {
      if (action.type === 'allocate' && action.stat.startsWith(`${id}.`)) {
        if (!config.unlocked(s)) return { ok: false, reason: 'locked' };
        const statId = action.stat.slice(id.length + 1);
        const def = config.stats.find((d) => d.id === statId);
        if (!def || def.locked?.(s)) return { ok: false, reason: 'locked' };
        const st = slice(s);
        const now = st.points[statId] ?? 0;
        if (action.delta === 1) {
          if (used(st) >= st.trust) return { ok: false, reason: 'cannot_afford' };
          st.points[statId] = now + 1;
        } else {
          if (now <= 0) return { ok: false, reason: 'invalid' };
          st.points[statId] = now - 1;
        }
        return { ok: true };
      }
      if (action.type !== 'buy') return undefined;
      const st = slice(s);
      const purge = config.purge;
      if (purge && action.id === purge.buyId) {
        if (!config.unlocked(s)) return { ok: false, reason: 'locked' };
        const enemy = config.enemy ?? config.drifted;
        const price = D(purge.cost(s));
        if (res(s, enemy).lt(1)) return { ok: false, reason: 'invalid' };
        if (res(s, purge.currency).lt(price)) return { ok: false, reason: 'cannot_afford' };
        addRes(s, purge.currency, price.neg());
        s.resources[enemy] = res(s, enemy).mul(1 - purge.fraction);
        return { ok: true };
      }
      if (action.id === config.launch.buyId) {
        if (!config.unlocked(s)) return { ok: false, reason: 'locked' };
        const each = D(config.launch.cost(s));
        const have = res(s, config.launch.currency);
        const want = action.amount === 'max' ? have.div(each).floor() : D(action.amount);
        if (want.lt(1) || have.lt(each.mul(want))) return { ok: false, reason: 'cannot_afford' };
        addRes(s, config.launch.currency, each.mul(want).neg());
        addRes(s, config.population, want);
        return { ok: true };
      }
      if (action.id === config.trust.buyId) {
        if (!config.unlocked(s)) return { ok: false, reason: 'locked' };
        if (st.trust >= capOf(s)) return { ok: false, reason: 'maxed' };
        const price = config.trust.cost(st.trust);
        if (res(s, config.trust.currency).lt(price)) return { ok: false, reason: 'cannot_afford' };
        addRes(s, config.trust.currency, -price);
        st.trust += 1;
        return { ok: true };
      }
      if (action.id === config.cap.buyId) {
        if (!config.unlocked(s)) return { ok: false, reason: 'locked' };
        if (res(s, config.cap.currency).lt(config.cap.cost))
          return { ok: false, reason: 'cannot_afford' };
        addRes(s, config.cap.currency, -config.cap.cost);
        st.capBought += 1;
        return { ok: true };
      }
      return undefined;
    },
    snapshot(s, out) {
      const unlocked = config.unlocked(s);
      const st = slice(s);
      const cap = capOf(s);
      const view: ProbesView = {
        unlocked,
        alive: res(s, config.population).toString(),
        drifted: res(s, config.drifted).toString(),
        stats: config.stats.map((d) => ({
          id: d.id,
          name: d.name,
          effect: d.effect,
          points: st.points[d.id] ?? 0,
          bonus: d.bonus ? d.bonus(s) : 0,
          locked: d.locked ? d.locked(s) : false,
        })),
        used: used(st),
        trust: st.trust,
        cap,
        lost: {
          hazard: stat(s, config.lostStats.hazard).toString(),
          drift: stat(s, config.lostStats.drift).toString(),
          battle: stat(s, config.lostStats.battle).toString(),
        },
        explored: Math.min(1, stat(s, config.explore.stat).div(config.explore.total).toNumber()),
      };
      out.minigames[id] = view;
      if (!unlocked) return;
      const simple = (
        buyId: string,
        currency: string,
        price: DecimalSource,
        owned: number,
        visible = true,
      ) => {
        const have = res(s, currency);
        const p = D(price);
        out.buyables[buyId] = {
          owned,
          amount: 1,
          cost: [{ resource: currency, amount: p.toString() }],
          affordable: have.gte(p),
          progress: p.lte(0) ? 1 : Math.max(0, Math.min(1, have.div(p).toNumber())),
          visible,
          output: '',
        };
      };
      simple(config.launch.buyId, config.launch.currency, config.launch.cost(s), 0);
      simple(
        config.trust.buyId,
        config.trust.currency,
        config.trust.cost(st.trust),
        st.trust,
        st.trust < cap,
      );
      simple(config.cap.buyId, config.cap.currency, config.cap.cost, st.capBought);
      const purge = config.purge;
      if (purge)
        simple(
          purge.buyId,
          purge.currency,
          purge.cost(s),
          0,
          res(s, config.enemy ?? config.drifted).gte(1),
        );
      out.values[`${id}.explored`] = view.explored;
    },
  };
}
