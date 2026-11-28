import { formatNumber } from '../../engine/decimal';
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
import type { Engine, GameState, Snapshot } from '../../engine/types';
import {
  B,
  growthMult,
  need,
  rackMult,
  towerMult,
  reachShare,
  runSize,
  seasonAt,
  seasonGrowth,
  seasonTrade,
  suppliesPerShared,
} from './balance';
import { dialSlice } from './systems/shareDial';
import type { LibraryView } from './systems/library';

const MIN = 60;
const s0 = (engine: Engine) => engine.getState();

/** The idle player does not play the Sunwell, so it does not pay for it either. */
const SKIP = ['v_sunwell', 'v_sunwell_mirror'];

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
export const verdantCheckpoints: Checkpoint[] = [
  {
    id: 'rack',
    label: 'First Grow Rack',
    reached: (s) => count(s, 'rack') >= 1,
    min: 45,
    max: 75,
  },
  {
    id: 'mind',
    label: 'Mind panel',
    reached: (s) => !!s.flags['panel.mind'],
    min: 6 * MIN,
    max: 10 * MIN,
  },
  {
    id: 'library',
    label: 'Library opened',
    reached: (s) => owns(s, 'v_library'),
    min: 12 * MIN,
    max: 18 * MIN,
  },
  { id: 'act1', label: 'End of Act 1', reached: (s) => s.act >= 2, min: 60 * MIN, max: 100 * MIN },
  { id: 'act2', label: 'End of Act 2', reached: (s) => s.act >= 3, min: 135 * MIN, max: 195 * MIN },
  {
    id: 'sky',
    label: 'Every world alive',
    reached: (s) => s.act >= 4,
    min: 240 * MIN,
    max: 360 * MIN,
  },
];

/** Smallest dial (in steps of 5) that shares all of Need from `leaving` sprouts per second. */
export function optimalDial(leaving: number, needPerSecond: number): number {
  if (leaving <= 0) return 100;
  return Math.min(100, Math.ceil(((needPerSecond / leaving) * 100) / 5) * 5);
}

/**
 * The dial sweep for §12: what dial maximizes supplies in spring and in autumn, given the vault
 * as it stands now. Spring grows 1.5x as many sprouts; autumn's Need is 1.5x higher.
 */
export function dialSweep(s: GameState, leavingNow: number): { spring: number; autumn: number } {
  const base = leavingNow / Math.max(1e-9, seasonGrowth(s));
  const needBase = need(s) / Math.max(1e-9, seasonTrade(s));
  const at = (i: number) => optimalDial(base * B.seasons.growth[i], needBase * B.seasons.trade[i]);
  return { spring: at(0), autumn: at(2) };
}

export interface VerdantPolicyOptions {
  /** Germinations per second while the player still plants by hand. */
  clickRate: number;
  /** The player stops clicking once this many racks run. */
  clickUntilRacks: number;
  /**
   * Racks and towers are bought only while sprouts per second stay below this many times Need
   * (and below what the water bought with Need's supplies can sustain).
   */
  growCap: number;
  /** Dial points above the minimum that meets Need. */
  headroom: number;
  /** Hold off on forecast models while goodwill research waits on sap. */
  deferModels: boolean;
}

/**
 * A simple idle player: share exactly what the valley needs and plant the rest, buy the cheapest
 * useful thing, spend goodwill where the next research node needs it, take the first option.
 */
export function verdantPolicy(opts: Partial<VerdantPolicyOptions> = {}): Policy {
  const o: VerdantPolicyOptions = {
    clickRate: 2,
    clickUntilRacks: 3,
    growCap: 3,
    headroom: 20,
    deferModels: false,
    ...opts,
  };
  const interval = 0.25;
  let clickDebt = 0;
  let tick = 0;
  const sweeps: number[] = [];
  let nextSweep = 0;

  function leaving(s: GameState): number {
    const st = dialSlice(s);
    return st.shared + st.planted;
  }

  function act1(engine: Engine, snap: Snapshot): void {
    const s = engine.getState();
    if (count(s, 'rack') < o.clickUntilRacks && res(s, 'water').gte(1)) {
      clickDebt += o.clickRate * interval;
      while (clickDebt >= 1) {
        clickDebt -= 1;
        engine.dispatch({ type: 'click', target: 'germinate' });
      }
    }
    if (tick % 4 !== 0) return;

    // Dial: share Need with some headroom, so a stock builds in the nursery that keeps supplies
    // coming if the water runs out. With little water left, stop planting altogether.
    const out = Math.max(leaving(s), Number(snap.resources.sprouts.rate ?? 0));
    const lowWater = res(s, 'water').lt(
      Math.max(50, Number(snap.resources.sprouts.rate ?? 0) * 10),
    );
    const want = out > 0 ? optimalDial(out, need(s)) : 50;
    const dial = lowWater ? 100 : Math.min(100, want + o.headroom);
    if (dial !== (snap.values.dial ?? 50))
      engine.dispatch({ type: 'setValue', id: 'dial', value: dial });
    if (out > 0 && s.time >= nextSweep && count(s, 'rack') > 0) {
      nextSweep = s.time + 30;
      const sweep = dialSweep(s, out);
      sweeps.push(sweep.autumn - sweep.spring);
    }

    // Water: never let the racks run dry, and always keep the price of one run in hand.
    const run = snap.buyables.run;
    const water = amount(snap, 'water');
    const rate = Number(snap.resources.sprouts.rate ?? 0);
    const runPrice = Number(run?.cost[0]?.amount ?? 60);
    if (run?.affordable && water < Math.max(50, rate * 20)) {
      engine.dispatch({ type: 'buy', id: 'run', amount: 1 });
    }
    const stuck = water < 1 && amount(snap, 'nursery') < 1 && !run?.affordable;
    if (stuck && snap.upgrades.vf_rain?.state === 'affordable')
      engine.dispatch({ type: 'buyUpgrade', id: 'vf_rain' });

    mind(engine, snap);

    // Racks, towers and beacons. When the dial sits below 100 the valley's Need is the limit:
    // light a beacon. Otherwise growing is the limit: build.
    const reserve = water > Math.max(300, rate * 120) ? 0 : runPrice * 1.5;
    // Every sprout costs water, but only shared sprouts (up to Need) earn supplies: keep growth
    // within a few times Need, and light beacons to raise Need instead.
    // Output at an average season, so a spring purchase does not overshoot by autumn.
    const potential = (g: GameState) =>
      ((count(g, 'rack') * B.rack.rate * rackMult(g) +
        count(g, 'tower') * B.tower.rate * towerMult(g)) *
        growthMult(g)) /
      Math.max(1e-9, seasonGrowth(g));
    for (let i = 0; i < 20; i++) {
      const fresh = i === 0 ? snap : engine.snapshot();
      const now = engine.getState();
      const supplies = res(now, 'supplies').toNumber();
      const sustain = (suppliesPerShared(now) * runSize(now)) / Math.max(1, runPrice);
      const needLimited =
        potential(now) > (need(now) / seasonTrade(now)) * Math.min(sustain * 0.7, o.growCap);
      const priceOf = (id: string) => {
        const view = fresh.buyables[id];
        return view?.visible && view.cost.length > 0 ? Number(view.cost[0].amount) : Infinity;
      };
      const beacon = priceOf('beacon');
      const grower = priceOf('tower') <= priceOf('rack') * 40 ? 'tower' : 'rack';
      const growerPrice = priceOf(grower);
      let pick: string;
      if (needLimited) pick = 'beacon';
      else pick = beacon <= growerPrice * 2 ? 'beacon' : grower;
      if (supplies < priceOf(pick) + reserve) break;
      if (!engine.dispatch({ type: 'buy', id: pick, amount: 1 }).ok) break;
    }
  }

  /** Shared by every act: research, goodwill or spores into roots and rings, the table. */
  function mind(engine: Engine, snap: Snapshot, extraAlmanac = 0): void {
    const saveForLibrary =
      snap.upgrades.v_library !== undefined &&
      snap.upgrades.v_library.state !== 'owned' &&
      snap.upgrades.v_library.state !== 'hidden';
    // Goodwill ends the act: while a goodwill node waits on sap, more forecast models can wait.
    const goodwillWaiting = engine.pack.upgrades.some(
      (u) =>
        u.branch === 'goodwill' &&
        (snap.upgrades[u.id]?.state === 'available' ||
          snap.upgrades[u.id]?.state === 'affordable') &&
        snap.upgrades[u.id].cost.some((c) => c.resource === 'sap'),
    );
    const defer = goodwillWaiting && o.deferModels ? ['v_new_model', 'v_hindsight'] : [];
    for (const id of affordableUpgrades(engine, snap, [...SKIP, ...defer])) {
      const u = snap.upgrades[id];
      if (saveForLibrary && id !== 'v_library' && u.cost.some((c) => c.resource === 'dreams'))
        continue;
      const supplies = u.cost.find((c) => c.resource === 'supplies');
      if (supplies && amount(snap, 'supplies') < Number(supplies.amount) * 1.2) continue;
      engine.dispatch({ type: 'buyUpgrade', id });
    }
    // Library: discover the next species once no research node is waiting on dreams.
    const lib = snap.minigames.library as LibraryView | undefined;
    if (lib?.open && lib.canAfford && lib.next) {
      const dreams = amount(snap, 'dreams');
      const waiting = pendingCosts(snap, 'dreams').filter((c) => c > dreams);
      const cheapest = Math.min(Infinity, ...waiting);
      if (waiting.length === 0 || lib.next.cost * 4 <= cheapest - dreams || lib.next.free)
        engine.dispatch({ type: 'buy', id: 'species', amount: 1 });
    }

    let unspent = snap.values['compute.unspent'] ?? 0;
    let rings = snap.values.rings ?? 1;
    let roots = snap.values.roots ?? 1;
    const cap = Number(snap.resources.sap.cap ?? 1000);
    const perRing = cap / Math.max(1, rings);
    const pending = pendingCosts(snap, 'sap');
    const table = snap.minigames.tournament as TournamentView | undefined;
    if (table?.unlocked) pending.push(Number(table.entry));
    while (unspent >= 1) {
      const capacity = rings * perRing;
      const tooBig = pending.filter((c) => c > capacity);
      const nothingFits = pending.length > 0 && tooBig.length === pending.length;
      const wantRing = nothingFits || (tooBig.length > 0 && roots >= Math.max(5, rings / 3));
      const stat = wantRing ? 'rings' : 'roots';
      if (!engine.dispatch({ type: 'allocate', stat, delta: 1 }).ok) break;
      if (wantRing) rings++;
      else roots++;
      unspent--;
    }

    // Weather Table: only while some node still needs almanac, and sap is not needed for dreams.
    // The almanac nodes only appear after the first win, so play until What the Valley Needs.
    const reveal = s0(engine).act === 1 && !owns(s0(engine), 'v_valley_needs') ? 3000 : 0;
    const goal = Math.max(extraAlmanac, reveal, ...pendingCosts(snap, 'almanac'), 0);
    const dreams = amount(snap, 'dreams');
    const needDreams = pendingCosts(snap, 'dreams').some((c) => c <= 1000 && c > dreams);
    if (
      table?.unlocked &&
      table.canRun &&
      amount(snap, 'almanac') < goal &&
      !needDreams &&
      amount(snap, 'sap') >= cap * 0.9
    ) {
      let best = 0;
      table.strategies.forEach((st, i) => {
        if (st.score > table.strategies[best].score) best = i;
      });
      if (best !== table.backed)
        engine.dispatch({
          type: 'minigame',
          game: 'tournament',
          op: 'back',
          args: { index: best },
        });
      engine.dispatch({ type: 'minigame', game: 'tournament', op: 'run' });
    }
    const wantAuto = amount(snap, 'almanac') < goal && !needDreams;
    if (table?.autoUnlocked && table.auto !== wantAuto)
      engine.dispatch({ type: 'toggle', id: 'tournament.auto', on: wantAuto });
  }

  function tend(engine: Engine, snap: Snapshot): void {
    const b = snap.buyables.tend;
    if (b?.visible && b.affordable && (snap.values['mycelium.tangle'] ?? 0) > 0.3)
      engine.dispatch({ type: 'buy', id: 'tend', amount: 1 });
  }

  function act2(engine: Engine, snap: Snapshot): void {
    if (tick % 4 !== 0) return;
    const s = engine.getState();
    mind(engine, snap);
    tend(engine, snap);

    // The ice is gone: recycle the machines and grow mirrors and wells to store warmth.
    if (res(s, 'ice').lte(0) && s.stats['ice.melted']?.gt(0)) {
      const capNow = Number(snap.resources.sap.cap ?? 0);
      if (pendingCosts(snap, 'sap').every((c) => c <= capNow)) {
        for (const id of ['engine', 'crawler']) {
          if (count(s, id) > 0) engine.dispatch({ type: 'recycle', id });
        }
      }
      if (count(s, 'well') < 1000) engine.dispatch({ type: 'buy', id: 'well', amount: 100 });
      for (let i = 0; i < 10 && count(engine.getState(), 'mirror') < 60_000; i++) {
        engine.dispatch({ type: 'buy', id: 'mirror', amount: 100 });
      }
      return;
    }

    const priceOf = (now: Snapshot, id: string) => {
      const b = now.buyables[id];
      return b?.visible && b.cost.length > 0 ? Number(b.cost[0].amount) : Infinity;
    };
    for (let i = 0; i < 40; i++) {
      const state = engine.getState();
      const now = engine.snapshot();
      const biomass = res(state, 'biomass').toNumber();
      const supply = now.values['power.supply'] ?? 0;
      const demand = now.values['power.demand'] ?? 0;
      const e = count(state, 'engine');
      const c = count(state, 'crawler');
      const g = count(state, 'grove');
      const wells = count(state, 'well');
      const rate = (stage: string) => Number(now.texts[`chain.${stage}.rate`] ?? 0);
      const machine = e <= c ? 'engine' : 'crawler';
      const machineFlow = Math.min(rate('thaw'), rate('soil'));
      let pick: string;
      if (wells < Math.min(1000, g * 4)) pick = 'well';
      else if (e < 1 || c < 1) pick = machine;
      else if (g < 1) pick = 'grove';
      else pick = rate('grow') <= machineFlow ? 'grove' : machine;
      const extra = pick === 'grove' ? 2 : pick === 'well' ? 0 : 0.01;
      if (supply < (demand + extra) * 1.05 && priceOf(now, 'mirror') <= biomass * 0.5)
        pick = 'mirror';
      let price = priceOf(now, pick);
      if (!(price <= biomass * 0.6)) {
        if (g < 1 || priceOf(now, machine) > biomass * 0.02) break;
        pick = machine;
        price = priceOf(now, pick);
      }
      if (!engine.dispatch({ type: 'buy', id: pick, amount: 1 }).ok) break;
    }
  }

  const DESIGN = ['hull', 'budding', 'hull', 'budding', 'sail', 'chart', 'hull', 'budding'];

  function act3(engine: Engine, snap: Snapshot): void {
    if (tick % 4 !== 0) return;
    const s = engine.getState();
    const view = snap.minigames.arks as ProbesView | undefined;
    const trustCost = Number(snap.buyables.atrust?.cost[0]?.amount ?? 0);
    mind(engine, snap, snap.buyables.atrust?.visible ? trustCost : 0);
    tend(engine, snap);
    for (const id of ['atrust', 'acap']) {
      const b = snap.buyables[id];
      if (b?.visible && b.affordable) engine.dispatch({ type: 'buy', id, amount: 1 });
    }
    if (!view) return;

    const resolveOpen = view.stats.some((st) => st.id === 'resolve' && !st.locked);
    let free = view.trust - view.used;
    let spent = view.used;
    while (free > 0) {
      let stat = DESIGN[spent % DESIGN.length];
      const resolve = view.stats.find((st) => st.id === 'resolve');
      if (resolveOpen && resolve && resolve.points + resolve.bonus < 3 && spent % 4 === 3)
        stat = 'resolve';
      if (!engine.dispatch({ type: 'allocate', stat: `arks.${stat}`, delta: 1 }).ok) break;
      free--;
      spent++;
    }
    if (resolveOpen) {
      const resolve = view.stats.find((st) => st.id === 'resolve');
      const bud = view.stats.find((st) => st.id === 'budding');
      if (resolve && bud && resolve.points + resolve.bonus < 2 && bud.points > 2 && free <= 0) {
        engine.dispatch({ type: 'allocate', stat: 'arks.budding', delta: -1 });
        engine.dispatch({ type: 'allocate', stat: 'arks.resolve', delta: 1 });
      }
    }

    for (const [id, want] of [
      ['engine', 60],
      ['crawler', 60],
      ['grove', 30],
    ] as const) {
      const b = snap.buyables[id];
      if (b?.visible && b.affordable && count(s, id) < want)
        engine.dispatch({ type: 'buy', id, amount: 1 });
    }

    const ready = view.trust >= 8 && view.used >= 8;
    if (ready && res(s, 'arks').lt(1000) && snap.buyables.ark?.affordable) {
      engine.dispatch({ type: 'buy', id: 'ark', amount: 10 });
      engine.dispatch({ type: 'buy', id: 'ark', amount: 1 });
    }
    const failsafe = snap.upgrades.vf_cutting;
    if (failsafe && failsafe.state !== 'hidden' && ready)
      engine.dispatch({ type: 'buyUpgrade', id: 'vf_cutting' });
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
    report() {
      const sorted = [...sweeps].sort((a, b) => a - b);
      const median = sorted.length ? sorted[Math.floor(sorted.length / 2)] : 0;
      const passed = median >= 20;
      return {
        lines: [
          `Dial sweep: autumn optimum minus spring optimum, median of ${sorted.length} samples in Act 1: ${median} points (target at least 20) ${passed ? 'ok' : 'LOW'}`,
        ],
        passed,
      };
    },
  };
}

/** One diagnostic line for `--trace`. */
export function verdantTrace(s: Readonly<GameState>): string {
  const g = s as GameState;
  const f = (id: string) => formatNumber(res(g, id), 'scientific', 'number');
  const owned = Object.keys(g.upgrades).filter((id) => g.upgrades[id] > 0).length;
  const mind = `r${count(g, 'roots')} g${count(g, 'rings')} | sap ${f('sap')} dr ${f('dreams')} al ${f('almanac')} sp ${count(g, 'species')} | up ${owned}`;
  if (g.act === 1) {
    const season = B.seasons.names[seasonAt(g).index];
    return [
      `act1 ${season} | sprouts ${f('sprouts')} | sup ${f('supplies')} | dial ${dialSlice(g).dial} need ${need(g).toFixed(1)}`,
      `rack ${count(g, 'rack')} tow ${count(g, 'tower')} bea ${count(g, 'beacon')} | gw ${f('goodwill')} canopy ${f('canopy')}`,
      mind,
    ].join(' | ');
  }
  if (g.act === 2) {
    return [
      `act2 | bio ${f('biomass')} | ice ${f('ice')}`,
      `e ${count(g, 'engine')} c ${count(g, 'crawler')} g ${count(g, 'grove')} m ${count(g, 'mirror')} w ${count(g, 'well')}`,
      `spores ${f('spores')} warmth ${f('warmth')}`,
      mind,
    ].join(' | ');
  }
  return [
    `act${g.act} | bio ${f('biomass')} | arks ${f('arks')} wild ${f('wild')} blight ${f('blight')}`,
    `reach ${reachShare(g).toExponential(2)} | vigor ${f('vigor')} | e ${count(g, 'engine')} c ${count(g, 'crawler')} g ${count(g, 'grove')}`,
    mind,
  ].join(' | ');
}
