import type { MarketView } from '../../engine/modules/market';
import type { TournamentView } from '../../engine/modules/tournament';
import {
  affordableUpgrades,
  amount,
  answerPrompts,
  type Checkpoint,
  type Policy,
} from '../../engine/sim/policy';
import { count, owns, res } from '../../engine/state';
import { formatNumber } from '../../engine/decimal';
import type { Engine, GameState, Snapshot } from '../../engine/types';
import { salesSlice } from './systems/sales';

const MIN = 60;

/** Costs in `resource` of every revealed, unbought research node. */
function pendingCosts(snap: Snapshot, resource: string): number[] {
  const out: number[] = [];
  for (const id of Object.keys(snap.upgrades)) {
    const u = snap.upgrades[id];
    if (u.state !== 'available' && u.state !== 'affordable') continue;
    for (const c of u.cost) if (c.resource === resource) out.push(Number(c.amount));
  }
  return out;
}

/** GAME_DESIGN §12 balance targets. */
export const clipsCheckpoints: Checkpoint[] = [
  {
    id: 'bender',
    label: 'First AutoBender',
    reached: (s) => count(s, 'autobender') >= 1,
    min: 45,
    max: 75,
  },
  {
    id: 'compute',
    label: 'Compute panel',
    reached: (s) => !!s.flags['panel.compute'],
    min: 6 * MIN,
    max: 10 * MIN,
  },
  {
    id: 'press',
    label: 'MegaPress',
    reached: (s) => owns(s, 'u_mega_press'),
    min: 30 * MIN,
    max: 45 * MIN,
  },
  { id: 'act1', label: 'End of Act 1', reached: (s) => s.act >= 2, min: 60 * MIN, max: 100 * MIN },
  { id: 'act2', label: 'End of Act 2', reached: (s) => s.act >= 3, min: 135 * MIN, max: 195 * MIN },
  {
    id: 'universe',
    label: 'Universe converted',
    reached: (s) => s.act >= 4,
    min: 240 * MIN,
    max: 360 * MIN,
  },
];

export interface ClipsPolicyOptions {
  /** Clicks per second while the player is still bending by hand. */
  clickRate: number;
  /** The player stops clicking once this many AutoBenders run. */
  clickUntilBenders: number;
}

/**
 * A simple idle player: buy the cheapest useful thing, keep the price where stock stays near
 * zero, spend trust where the next research node needs it, take the first option when asked.
 */
export function clipsPolicy(opts: Partial<ClipsPolicyOptions> = {}): Policy {
  const o: ClipsPolicyOptions = { clickRate: 3, clickUntilBenders: 8, ...opts };
  const interval = 0.25;
  let clickDebt = 0;
  let tick = 0;

  function act1(engine: Engine, snap: Snapshot): void {
    const s = engine.getState();
    // Bend by hand early on.
    if (count(s, 'autobender') < o.clickUntilBenders) {
      clickDebt += o.clickRate * interval;
      while (clickDebt >= 1) {
        clickDebt -= 1;
        engine.dispatch({ type: 'click', target: 'bend' });
      }
    }
    if (tick % 4 !== 0) return; // everything else once per second

    // Wire: never let the floor stop.
    const spool = snap.buyables.spool;
    const wire = amount(snap, 'wire');
    const clipRate = Number(snap.resources.clips.rate);
    if (spool?.affordable && wire < Math.max(50, clipRate * 4) && snap.values['spool.auto'] !== 1) {
      engine.dispatch({ type: 'buy', id: 'spool', amount: 1 });
    } else if (spool?.affordable && wire < 1) {
      engine.dispatch({ type: 'buy', id: 'spool', amount: 1 });
    }
    const failsafe = snap.upgrades.f_advance;
    if (failsafe?.state === 'affordable') engine.dispatch({ type: 'buyUpgrade', id: 'f_advance' });

    // Price: keep stock near zero.
    const price = snap.values.price ?? 0.25;
    const stock = amount(snap, 'stock');
    const making = Math.max(
      clipRate,
      o.clickRate * (count(s, 'autobender') < o.clickUntilBenders ? 1 : 0),
    );
    if (stock > Math.max(20, making * 6) && price > 0.011) {
      engine.dispatch({ type: 'setValue', id: 'price', value: price - 0.01 });
    } else if (stock < Math.max(2, making * 1.5)) {
      engine.dispatch({ type: 'setValue', id: 'price', value: price + 0.01 });
    }

    // Research: anything affordable, in doc order. Gifts only with cash to spare.
    for (const id of affordableUpgrades(engine, snap)) {
      if (
        id === 'u_gift' &&
        amount(snap, 'cash') < Number(snap.upgrades.u_gift.cost[0]?.amount ?? 0) * 3
      )
        continue;
      engine.dispatch({ type: 'buyUpgrade', id });
    }

    // Trust: memory only when nothing revealed fits in the cycle bank, otherwise cores.
    let unspent = snap.values['compute.unspent'] ?? 0;
    let memory = snap.values.memory ?? 1;
    let coresNow = snap.values.cores ?? 1;
    const cap = Number(snap.resources.cycles.cap ?? 1000);
    const perMemory = cap / Math.max(1, memory);
    const pending = pendingCosts(snap, 'cycles');
    const arenaView = snap.minigames.tournament as TournamentView | undefined;
    if (arenaView?.unlocked) pending.push(Number(arenaView.entry));
    while (unspent >= 1) {
      const capacity = memory * perMemory;
      const tooBig = pending.filter((c) => c > capacity);
      const nothingFits = pending.length > 0 && tooBig.length === pending.length;
      // Keep a modest core count, then bank memory toward the nodes that do not fit yet.
      const wantMemory = nothingFits || (tooBig.length > 0 && coresNow >= Math.max(5, memory / 3));
      const stat = wantMemory ? 'memory' : 'cores';
      if (!engine.dispatch({ type: 'allocate', stat, delta: 1 }).ok) break;
      if (wantMemory) memory++;
      else coresNow++;
      unspent--;
    }

    // Arena: only while some node still needs foresight (cycles left full turn into insight).
    const arena = snap.minigames.tournament as TournamentView | undefined;
    const foresightGoal = Math.max(1, ...pendingCosts(snap, 'foresight'));
    const wantForesight = amount(snap, 'foresight') < foresightGoal;
    if (arena?.unlocked && arena.canRun && wantForesight && amount(snap, 'cycles') >= cap * 0.9) {
      let bestIndex = 0;
      arena.strategies.forEach((st, i) => {
        if (st.score > arena.strategies[bestIndex].score) bestIndex = i;
      });
      if (bestIndex !== arena.backed) {
        engine.dispatch({
          type: 'minigame',
          game: 'tournament',
          op: 'back',
          args: { index: bestIndex },
        });
      }
      engine.dispatch({ type: 'minigame', game: 'tournament', op: 'run' });
    }
    if (arena?.autoUnlocked && !arena.auto)
      engine.dispatch({ type: 'toggle', id: 'tournament.auto', on: true });

    // Market Desk: park $10,000 once to reveal the buyout, then take it back out.
    const desk = snap.minigames.market as MarketView | undefined;
    if (desk?.unlocked) {
      if (!s.flags['desk.rich'] && desk.total < 10_000 && amount(snap, 'cash') >= 10_500) {
        engine.dispatch({ type: 'minigame', game: 'market', op: 'deposit', args: { fraction: 1 } });
      } else if (s.flags['desk.rich'] && desk.balance > 0) {
        engine.dispatch({ type: 'minigame', game: 'market', op: 'withdraw' });
      }
    }

    // Machines and ads. When clips pile up at the price floor, demand is the limit: advertise.
    // Otherwise production is the limit: buy the cheapest machine.
    const reserve =
      Number(spool?.cost[0]?.amount ?? 20) * (snap.values['spool.auto'] === 1 ? 1 : 2);
    const glut = price <= 0.021 && stock > Math.max(50, making * 10);
    for (let i = 0; i < 20; i++) {
      const fresh = i === 0 ? snap : engine.snapshot();
      const cash = res(engine.getState(), 'cash').toNumber();
      const priceOf = (id: string) => {
        const view = fresh.buyables[id];
        return view?.visible && view.cost.length > 0 ? Number(view.cost[0].amount) : Infinity;
      };
      const ads = priceOf('ads');
      const machine =
        priceOf('megapress') <= priceOf('autobender') * 40 ? 'megapress' : 'autobender';
      const machinePrice = priceOf(machine);
      let pick: string;
      if (glut) pick = ads <= machinePrice * 50 ? 'ads' : machine;
      else pick = ads <= machinePrice * 2 ? 'ads' : machine;
      if (cash < priceOf(pick) + reserve) break;
      if (!engine.dispatch({ type: 'buy', id: pick, amount: 1 }).ok) break;
    }
  }

  return {
    interval,
    act(engine, snap) {
      tick++;
      if (answerPrompts(engine, snap)) return;
      if (snap.act === 1) act1(engine, snap);
    },
  };
}

/** One diagnostic line for `--trace`. */
export function clipsTrace(s: Readonly<GameState>): string {
  const f = (id: string) => formatNumber(res(s, id), 'short', 'number');
  const owned = Object.keys(s.upgrades).filter((id) => s.upgrades[id] > 0).length;
  return [
    `act${s.act}`,
    `clips ${f('clips')}`,
    `cash ${f('cash')}`,
    `price ${salesSlice(s as GameState).price.toFixed(2)}`,
    `ab ${count(s, 'autobender')} mp ${count(s, 'megapress')} ads ${count(s, 'ads')}`,
    `trust ${f('trust')} c${count(s, 'cores')} m${count(s, 'memory')}`,
    `cy ${f('cycles')} in ${f('insight')} fs ${f('foresight')}`,
    `up ${owned}`,
  ].join(' | ');
}
