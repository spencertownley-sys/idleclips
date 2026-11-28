import { canAfford, costProgress, pay, pushLog, snapCosts, sys, timesBought } from '../state';
import type {
  ActionResult,
  GameState,
  MetaState,
  SystemModule,
  UpgradeDef,
  UpgradeViewState,
} from '../types';

export interface UpgradesConfig {
  id?: string;
  /** Seconds between visibility scans. */
  scanInterval?: number;
  /** How many steps ahead locked nodes are shown (1 by default, 2 with a prestige perk). */
  lookahead?(s: GameState, meta: MetaState): number;
  /** Whether the research map is open; nothing is revealed before that. */
  active(s: GameState): boolean;
  availableLine?(name: string): string;
  boughtLine?(name: string): string;
}

interface Slice {
  seen: Record<string, boolean>;
  clock: number;
}

export function maxBuysOf(def: UpgradeDef): number {
  return def.maxBuys ?? 1;
}

/** Research nodes and failsafes: visibility, purchase, repeatables. */
export function upgrades(config: UpgradesConfig): SystemModule {
  const id = config.id ?? 'upgrades';
  const interval = config.scanInterval ?? 0.25;
  const slice = (s: GameState) => sys<Slice>(s, id, () => ({ seen: {}, clock: interval }));

  function scan(s: GameState, defs: UpgradeDef[], onSeen?: (def: UpgradeDef) => void): void {
    const st = slice(s);
    for (const def of defs) {
      if (st.seen[def.id]) continue;
      if (def.visible(s)) {
        st.seen[def.id] = true;
        onSeen?.(def);
      }
    }
  }

  function buy(s: GameState, def: UpgradeDef, isFailsafe: boolean): ActionResult {
    const st = slice(s);
    const bought = timesBought(s, def.id);
    if (isFailsafe ? !def.visible(s) : !st.seen[def.id]) return { ok: false, reason: 'locked' };
    if (!isFailsafe && bought >= maxBuysOf(def)) return { ok: false, reason: 'maxed' };
    const costs = def.cost(bought, s);
    if (!canAfford(s, costs)) return { ok: false, reason: 'cannot_afford' };
    pay(s, costs);
    s.upgrades[def.id] = bought + 1;
    def.apply(s);
    return { ok: true };
  }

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
      if (!config.active(s)) return;
      scan(s, ctx.pack.upgrades, (def) => {
        if (config.availableLine) pushLog(s, ctx.bus, config.availableLine(def.name), 'info');
      });
    },
    handle(s, action, ctx) {
      if (action.type !== 'buyUpgrade') return undefined;
      const def = ctx.pack.upgrades.find((u) => u.id === action.id);
      const failsafe = def ? undefined : ctx.pack.failsafes.find((u) => u.id === action.id);
      const target = def ?? failsafe;
      if (!target) return { ok: false, reason: 'invalid' };
      const result = buy(s, target, !def);
      if (result.ok) {
        ctx.bus.emit('upgradeBought', { id: target.id });
        if (config.boughtLine) pushLog(s, ctx.bus, config.boughtLine(target.name), 'good');
        // Reveal what this purchase unlocked right away, so the map never lags a click.
        scan(s, ctx.pack.upgrades);
      }
      return result;
    },
    snapshot(s, out, ctx) {
      const st = slice(s);
      const depth = config.lookahead ? config.lookahead(s, ctx.meta) : 1;
      const defs = ctx.pack.upgrades;
      // Locked nodes: not revealed yet, but every prerequisite is revealed (or itself locked,
      // for deeper lookahead).
      const shown = new Set<string>(defs.filter((d) => st.seen[d.id]).map((d) => d.id));
      const locked = new Set<string>();
      for (let pass = 0; pass < depth; pass++) {
        const added: string[] = [];
        for (const def of defs) {
          if (shown.has(def.id) || !def.requires || def.requires.length === 0) continue;
          if (def.requires.every((r) => shown.has(r))) added.push(def.id);
        }
        for (const a of added) {
          shown.add(a);
          locked.add(a);
        }
      }
      for (const def of defs) {
        const bought = timesBought(s, def.id);
        const costs = def.cost(bought, s);
        let state: UpgradeViewState;
        if (bought >= maxBuysOf(def)) state = 'owned';
        else if (st.seen[def.id]) state = canAfford(s, costs) ? 'affordable' : 'available';
        else state = locked.has(def.id) ? 'locked' : 'hidden';
        out.upgrades[def.id] = {
          state,
          cost: snapCosts(costs),
          timesBought: bought,
          progress: state === 'hidden' ? 0 : costProgress(s, costs),
        };
      }
      for (const def of ctx.pack.failsafes) {
        const bought = timesBought(s, def.id);
        const costs = def.cost(bought, s);
        const visible = def.visible(s);
        out.upgrades[def.id] = {
          state: !visible ? 'hidden' : canAfford(s, costs) ? 'affordable' : 'available',
          cost: snapCosts(costs),
          timesBought: bought,
          progress: visible ? costProgress(s, costs) : 0,
        };
      }
    },
  };
}
