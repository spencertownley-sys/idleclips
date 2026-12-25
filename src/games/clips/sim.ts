import type { MarketView } from '../../engine/modules/market';
import type { ProbesView } from '../../engine/modules/probes';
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

/**
 * The idle player does not play the timing mini-game, so it does not pay for it either. (An
 * active player gets those cycles back many times over from well-timed pulses.)
 */
const SKIP = ['u_resonator', 'u_resonator_coil', 'u_auto_arena'];

/** Costs in `resource` of every revealed, unbought research node. */
function pendingCosts(snap: Snapshot, resource: string): number[] {
  const out: number[] = [];
  for (const id of Object.keys(snap.upgrades)) {
    const u = snap.upgrades[id];
    if ((u.state !== 'available' && u.state !== 'affordable') || SKIP.includes(id)) continue;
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
    min: 15,
    max: 60,
  },
  {
    id: 'compute',
    label: 'Compute panel',
    reached: (s) => !!s.flags['panel.compute'],
    min: 2 * MIN,
    max: 4 * MIN,
  },
  {
    id: 'press',
    label: 'MegaPress',
    reached: (s) => owns(s, 'u_mega_press'),
    min: 12 * MIN,
    max: 25 * MIN,
  },
  { id: 'act1', label: 'End of Act 1', reached: (s) => s.act >= 2, min: 40 * MIN, max: 60 * MIN },
  { id: 'act2', label: 'End of Act 2', reached: (s) => s.act >= 3, min: 60 * MIN, max: 80 * MIN },
  {
    id: 'universe',
    label: 'Universe converted',
    reached: (s) => s.act >= 4,
    min: 90 * MIN,
    max: 120 * MIN,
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
  const o: ClipsPolicyOptions = { clickRate: 2, clickUntilBenders: 8, ...opts };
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
    for (const id of affordableUpgrades(engine, snap, SKIP)) {
      if (
        id === 'u_gift' &&
        amount(snap, 'cash') < Number(snap.upgrades.u_gift.cost[0]?.amount ?? 0) * 1.2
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
    // Small insight costs come first: insight only accrues while the cycle bank sits full.
    const insight = amount(snap, 'insight');
    const needInsight = pendingCosts(snap, 'insight').some((c) => c <= 1000 && c > insight);
    const wantForesight = amount(snap, 'foresight') < foresightGoal && !needInsight;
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

  /** Shared by Acts 2 to 4: research, gifts into cores and memory, the arena. */
  function mind(engine: Engine, snap: Snapshot, extraForesight = 0): void {
    for (const id of affordableUpgrades(engine, snap, SKIP))
      engine.dispatch({ type: 'buyUpgrade', id });
    let unspent = snap.values['compute.unspent'] ?? 0;
    let memory = snap.values.memory ?? 1;
    let coresNow = snap.values.cores ?? 1;
    const cap = Number(snap.resources.cycles.cap ?? 1000);
    const perMemory = cap / Math.max(1, memory);
    const pending = pendingCosts(snap, 'cycles');
    while (unspent >= 1) {
      const capacity = memory * perMemory;
      const tooBig = pending.some((c) => c > capacity);
      const stat = tooBig || memory < coresNow ? 'memory' : 'cores';
      if (!engine.dispatch({ type: 'allocate', stat, delta: 1 }).ok) break;
      if (stat === 'memory') memory++;
      else coresNow++;
      unspent--;
    }
    const arena = snap.minigames.tournament as TournamentView | undefined;
    const goal = Math.max(extraForesight, ...pendingCosts(snap, 'foresight'));
    if (
      arena?.unlocked &&
      arena.canRun &&
      amount(snap, 'foresight') < goal &&
      amount(snap, 'cycles') >= cap * 0.9
    ) {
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
  }

  function tendHive(engine: Engine, snap: Snapshot): void {
    for (const id of ['align', 'amuse']) {
      const b = snap.buyables[id];
      if (b?.visible && b.affordable) engine.dispatch({ type: 'buy', id, amount: 1 });
    }
  }

  function act2(engine: Engine, snap: Snapshot): void {
    if (tick % 4 !== 0) return;
    const s = engine.getState();
    const alignVisible = snap.buyables.align?.visible ? 5000 : 0;
    mind(engine, snap, alignVisible);
    const align = snap.buyables.align;
    if (align?.visible && align.affordable)
      engine.dispatch({ type: 'buy', id: 'align', amount: 1 });

    // Earth is used up: scrap the consumers and pour clips into lattices to charge the banks.
    // Scrapping the chain too early would strand ore and wire that are still to be made into clips.
    const spent = res(s, 'matter').lte(0) && res(s, 'ore').lt(1) && res(s, 'wire').lt(1);
    if (spent && s.stats['matter.used']?.gt(0)) {
      // Keep the Hive fed (and amused) until memory can hold what Departure costs.
      const capNow = Number(snap.resources.cycles.cap ?? 0);
      const enoughMemory = pendingCosts(snap, 'cycles').every((c) => c <= capNow);
      if (enoughMemory) {
        for (const id of ['harvester', 'spinner', 'foundry']) {
          if (count(s, id) > 0) engine.dispatch({ type: 'recycle', id });
        }
      } else {
        const amuse = snap.buyables.amuse;
        if (amuse?.visible && amuse.affordable && (snap.values['hive.restless'] ?? 99) < 30) {
          engine.dispatch({ type: 'buy', id: 'amuse', amount: 1 });
        }
        if ((snap.values.hive ?? 100) < 150)
          engine.dispatch({ type: 'setValue', id: 'hive', value: 200 });
      }
      if (count(s, 'cellbank') < 1000)
        engine.dispatch({ type: 'buy', id: 'cellbank', amount: 100 });
      for (let i = 0; i < 10 && count(engine.getState(), 'lattice') < 60_000; i++) {
        engine.dispatch({ type: 'buy', id: 'lattice', amount: 100 });
      }
      return;
    }

    // Keep clips back for any node priced in clips that is already on the map.
    const saving = pendingCosts(snap, 'spare').length > 0 && spent;
    const view = (id: string) => engine.snapshot().buyables[id];
    const priceOf = (id: string) => {
      const b = view(id);
      return b?.visible && b.cost.length > 0 ? Number(b.cost[0].amount) : Infinity;
    };
    for (let i = 0; i < 40; i++) {
      const state = engine.getState();
      const now = engine.snapshot();
      const spare = res(state, 'spare').toNumber();
      const supply = now.values['power.supply'] ?? 0;
      const demand = now.values['power.demand'] ?? 0;
      const h = count(state, 'harvester');
      const sp = count(state, 'spinner');
      const f = count(state, 'foundry');
      const cells = count(state, 'cellbank');
      const done =
        res(state, 'matter').lte(0) && res(state, 'ore').lt(1) && res(state, 'wire').lt(1);
      const rate = (stage: string) => Number(now.texts[`chain.${stage}.rate`] ?? 0);
      const drone = h <= sp ? 'harvester' : 'spinner';
      // Buy for the slowest stage of the chain.
      const droneFlow = Math.min(rate('harvest'), rate('spin'));
      let pick: string;
      if (done) pick = cells < 1000 ? 'cellbank' : '';
      else if (cells < Math.min(1000, f * 4)) pick = 'cellbank';
      // Once the matter is gone only the foundries can work through the wire that is left.
      else if (res(state, 'matter').lte(0)) pick = 'foundry';
      else if (h < 1 || sp < 1) pick = drone;
      else if (f < 1)
        pick = 'foundry'; // one of each drone, then save: no foundry, no income
      else pick = rate('forge') <= droneFlow ? 'foundry' : drone;
      // Power first: never add a consumer the grid cannot carry, unless a lattice is out of
      // reach (running under-powered still beats standing still).
      const extra = pick === 'foundry' ? 2 : pick === 'cellbank' || pick === '' ? 0 : 0.01;
      if (supply < (demand + extra) * 1.05 && (priceOf('lattice') <= spare * 0.5 || done))
        pick = 'lattice';
      if (!pick) break;
      let price = priceOf(pick);
      if (saving && pick !== 'cellbank' && pick !== 'lattice') break;
      if (!(price <= spare * 0.6)) {
        // Cannot afford the bottleneck yet: top up drones only while they are pocket change.
        if (done || f < 1 || priceOf(drone) > spare * 0.02) break;
        pick = drone;
        price = priceOf(pick);
      }
      if (!engine.dispatch({ type: 'buy', id: pick, amount: 1 }).ok) break;
    }
  }

  const DESIGN = [
    'shielding',
    'replication',
    'shielding',
    'replication',
    'speed',
    'survey',
    'shielding',
    'replication',
  ];

  function act3(engine: Engine, snap: Snapshot): void {
    if (tick % 4 !== 0) return;
    const s = engine.getState();
    const view = snap.minigames.probes as ProbesView | undefined;
    const trustCost = Number(snap.buyables.ptrust?.cost[0]?.amount ?? 0);
    mind(engine, snap, snap.buyables.ptrust?.visible ? trustCost : 0);
    tendHive(engine, snap);
    if (snap.values.hive !== undefined && snap.values.hive !== 100) {
      engine.dispatch({ type: 'setValue', id: 'hive', value: 100 });
    }
    for (const id of ['ptrust', 'pcap']) {
      const b = snap.buyables[id];
      if (b?.visible && b.affordable) engine.dispatch({ type: 'buy', id, amount: 1 });
    }
    if (!view) return;

    // Spend design points: survive first, then multiply, with a little reach and some arms.
    const armsOpen = view.stats.some((st) => st.id === 'arms' && !st.locked);
    let free = view.trust - view.used;
    let spent = view.used;
    while (free > 0) {
      let stat = DESIGN[spent % DESIGN.length];
      const arms = view.stats.find((st) => st.id === 'arms');
      if (armsOpen && arms && arms.points + arms.bonus < 3 && spent % 4 === 3) stat = 'arms';
      if (!engine.dispatch({ type: 'allocate', stat: `probes.${stat}`, delta: 1 }).ok) break;
      free--;
      spent++;
    }
    if (armsOpen) {
      const arms = view.stats.find((st) => st.id === 'arms');
      const rep = view.stats.find((st) => st.id === 'replication');
      if (arms && rep && arms.points + arms.bonus < 2 && rep.points > 2 && free <= 0) {
        engine.dispatch({ type: 'allocate', stat: 'probes.replication', delta: -1 });
        engine.dispatch({ type: 'allocate', stat: 'probes.arms', delta: 1 });
      }
    }

    // A few buildings by hand; with the Act 2 upgrades that is all the chain needs.
    for (const [id, want] of [
      ['harvester', 60],
      ['spinner', 60],
      ['foundry', 30],
    ] as const) {
      const b = snap.buyables[id];
      if (b?.visible && b.affordable && count(s, id) < want)
        engine.dispatch({ type: 'buy', id, amount: 1 });
    }

    // Launch once the design can outgrow its losses, and relaunch if the swarm dies out.
    const ready = view.trust >= 8 && view.used >= 8;
    if (ready && res(s, 'seeders').lt(1000) && snap.buyables.seeder?.affordable) {
      engine.dispatch({ type: 'buy', id: 'seeder', amount: 10 });
      engine.dispatch({ type: 'buy', id: 'seeder', amount: 1 });
    }
    const failsafe = snap.upgrades.f_core_dump;
    if (failsafe && failsafe.state !== 'hidden' && ready)
      engine.dispatch({ type: 'buyUpgrade', id: 'f_core_dump' });
  }

  return {
    interval,
    act(engine, snap) {
      tick++;
      if (answerPrompts(engine, snap)) return;
      if (snap.act === 1) act1(engine, snap);
      else if (snap.act === 2) act2(engine, snap);
      else if (snap.act === 3) act3(engine, snap);
    },
  };
}

/** One diagnostic line for `--trace`. */
export function clipsTrace(s: Readonly<GameState>): string {
  const f = (id: string) => formatNumber(res(s, id), 'scientific', 'number');
  const owned = Object.keys(s.upgrades).filter((id) => s.upgrades[id] > 0).length;
  const mind = `c${count(s, 'cores')} m${count(s, 'memory')} | cy ${f('cycles')} in ${f('insight')} fs ${f('foresight')} | up ${owned}`;
  if (s.act === 1) {
    return [
      `act1 | clips ${f('clips')} | cash ${f('cash')} | price ${salesSlice(s as GameState).price.toFixed(2)}`,
      `ab ${count(s, 'autobender')} mp ${count(s, 'megapress')} ads ${count(s, 'ads')} | trust ${f('trust')}`,
      mind,
    ].join(' | ');
  }
  if (s.act === 2) {
    return [
      `act2 | spare ${f('spare')} | matter ${f('matter')}`,
      `h ${count(s, 'harvester')} s ${count(s, 'spinner')} f ${count(s, 'foundry')} l ${count(s, 'lattice')} cb ${count(s, 'cellbank')}`,
      `gifts ${f('gifts')}`,
      mind,
    ].join(' | ');
  }
  const explored = s.stats.explored ? s.stats.explored.div(3e55).toNumber() : 0;
  return [
    `act${s.act} | spare ${f('spare')} | seeders ${f('seeders')} unbent ${f('unbent')}`,
    `explored ${explored.toExponential(2)} | renown ${f('renown')} | matter ${f('matter')} ore ${f('ore')} wire ${f('wire')} | h ${count(s, 'harvester')} s ${count(s, 'spinner')} f ${count(s, 'foundry')} | lost hz ${formatNumber(s.stats['lost.hazard'] ?? 0, 'scientific')} bt ${formatNumber(s.stats['lost.battle'] ?? 0, 'scientific')}`,
    mind,
  ].join(' | ');
}
