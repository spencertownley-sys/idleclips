import { BULK_LOOP_CAP } from './costs';
import { Decimal, ZERO } from './decimal';
import { canAfford, core, costProgress, count, pay, res, snapCosts } from './state';
import type { ActionResult, BuyableDef, BuyAmount, Cost, GameState, Snapshot } from './types';

export function visFlag(id: string): string {
  return `vis.${id}`;
}

export function ownedOf(s: GameState, def: BuyableDef): number {
  return count(s, def.countKey ?? def.id);
}

function mergeCosts(into: Map<string, Decimal>, costs: Cost[]): void {
  for (const c of costs) into.set(c.resource, (into.get(c.resource) ?? ZERO).add(c.amount));
}

function toCosts(map: Map<string, Decimal>): Cost[] {
  return [...map].map(([resource, amount]) => ({ resource, amount }));
}

/** Total cost of the next `n` units. */
export function bulkCostOf(s: GameState, def: BuyableDef, n: number): Cost[] {
  const owned = ownedOf(s, def);
  if (n <= 1) return def.cost(owned, s);
  if (def.bulkCost) return def.bulkCost(owned, n, s);
  const total = new Map<string, Decimal>();
  const capped = Math.min(n, BULK_LOOP_CAP);
  for (let i = 0; i < capped; i++) mergeCosts(total, def.cost(owned + i, s));
  return toCosts(total);
}

/** How many units the player can afford right now. */
export function maxAffordableOf(s: GameState, def: BuyableDef): number {
  const owned = ownedOf(s, def);
  if (def.maxAffordable) return Math.max(0, Math.floor(def.maxAffordable(owned, s)));
  const total = new Map<string, Decimal>();
  let n = 0;
  while (n < BULK_LOOP_CAP) {
    mergeCosts(total, def.cost(owned + n, s));
    let ok = true;
    for (const [resource, amount] of total) {
      if (res(s, resource).lt(amount)) {
        ok = false;
        break;
      }
    }
    if (!ok) break;
    n++;
  }
  return n;
}

function resolveAmount(s: GameState, def: BuyableDef, amount: BuyAmount): number {
  if (amount === 'max') return maxAffordableOf(s, def);
  return amount;
}

export function buyBuyable(
  s: GameState,
  def: BuyableDef,
  amount: BuyAmount,
): ActionResult & { bought?: number } {
  if (!s.flags[visFlag(def.id)]) return { ok: false, reason: 'locked' };
  const n = resolveAmount(s, def, amount);
  if (n < 1) return { ok: false, reason: 'cannot_afford' };
  const costs = bulkCostOf(s, def, n);
  if (!canAfford(s, costs)) return { ok: false, reason: 'cannot_afford' };
  pay(s, costs);
  const key = def.countKey ?? def.id;
  s.counts[key] = count(s, key) + n;
  def.onBuy?.(s, n);
  return { ok: true, bought: n };
}

/** Refunds the full price of every unit of one buyable. */
export function recycleBuyable(s: GameState, def: BuyableDef): ActionResult {
  if (!def.refundable) return { ok: false, reason: 'invalid' };
  const key = def.countKey ?? def.id;
  const owned = count(s, key);
  if (owned < 1) return { ok: false, reason: 'invalid' };
  s.counts[key] = 0;
  const refund = bulkCostOf(s, def, owned);
  for (const c of refund) s.resources[c.resource] = res(s, c.resource).add(c.amount);
  return { ok: true };
}

export function snapshotBuyables(s: GameState, defs: BuyableDef[], out: Snapshot): void {
  const bulk = core(s).bulk;
  for (const def of defs) {
    const visible = !!s.flags[visFlag(def.id)] && def.visible(s);
    const owned = ownedOf(s, def);
    if (!visible) {
      out.buyables[def.id] = {
        owned,
        amount: 1,
        cost: [],
        affordable: false,
        progress: 0,
        visible: false,
        output: '',
      };
      continue;
    }
    const selection = def.bulk ? (bulk[def.panel] ?? 1) : 1;
    const amount = selection === -1 ? Math.max(1, maxAffordableOf(s, def)) : selection;
    const costs = bulkCostOf(s, def, amount);
    out.buyables[def.id] = {
      owned,
      amount,
      cost: snapCosts(costs),
      affordable: canAfford(s, costs),
      progress: costProgress(s, costs),
      visible: true,
      output: def.output ? def.output(s) : '',
    };
  }
}
