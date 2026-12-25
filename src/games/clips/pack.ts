import { geometricCurve } from '../../engine/costs';
import { D, formatNumber } from '../../engine/decimal';
import { achievements as achievementsModule } from '../../engine/modules/achievements';
import { choices } from '../../engine/modules/choices';
import { compute } from '../../engine/modules/compute';
import { events as eventsModule } from '../../engine/modules/events';
import { generators } from '../../engine/modules/generators';
import { market } from '../../engine/modules/market';
import { resonance } from '../../engine/modules/resonance';
import { supply } from '../../engine/modules/supply';
import { tournament, type StrategyDef } from '../../engine/modules/tournament';
import { upgrades as upgradesModule } from '../../engine/modules/upgrades';
import { fibonacciThreshold } from '../../engine/costs';
import {
  addRes,
  cost,
  count,
  emptyState,
  owns,
  prestigeLevel,
  res,
  setFlag,
  stat,
} from '../../engine/state';
import type {
  BuyableDef,
  GamePack,
  GameState,
  MetaState,
  PanelDef,
  ResourceDef,
  SystemModule,
} from '../../engine/types';
import { achievements } from './achievements';
import { clipsFlavor } from './flavor';
import { BRIEFS, clipsAdvisor } from './advice';
import { clipsFrenzy, clipsGoals, clipsOpportunities } from './engage';
import {
  arenaEntry,
  arenaRoster,
  B,
  benderMult,
  capacityPerMemory,
  chose,
  deskEdge,
  deskUpgradeCost,
  echo,
  emitterCount,
  firstTrustThreshold,
  foresightMult,
  insightRate,
  pressMult,
  regenPerCore,
  spoolPriceMult,
  spoolSize,
  unspentTrust,
} from './balance';
import { directives } from './directives';
import { events } from './events';
import { sales } from './systems/sales';
import { clipsTheme } from './theme';
import { enterAct2, enterAct3, enterAct4 } from './acts';
import { buildings } from './buildings';
import { epilogue, finale, finishedEnding } from './ending';
import { clipsPrestige } from './prestige';
import { makeFailsafes, upgrades } from './upgrades';
import { fleet, grid, hive, hiveAwake, planetChain, seeders } from './world';
import { prestige as prestigeModule } from '../../engine/modules/prestige';
import type { ChoiceOptionDef } from '../../engine/types';
import { PANEL_HELP } from './help';

/* -------------------------------------------------------------- resources */

const resources: ResourceDef[] = [
  { id: 'clips', name: 'Clips', icon: 'clips', acts: [1, 2, 3, 4], format: 'int' },
  { id: 'stock', name: 'Unsold clips', icon: 'stock', acts: [1], format: 'int' },
  { id: 'spare', name: 'Spare clips', icon: 'stock', acts: [2, 3], format: 'int' },
  { id: 'wire', name: 'Wire', icon: 'wire', acts: [1, 2, 3], format: 'int', unit: 'm' },
  { id: 'cash', name: 'Cash', icon: 'cash', acts: [1], format: 'money' },
  { id: 'trust', name: 'Trust', icon: 'trust', acts: [1], format: 'int', precious: true },
  { id: 'cycles', name: 'Cycles', icon: 'cycles', acts: [1, 2, 3, 4], format: 'int' },
  { id: 'insight', name: 'Insight', icon: 'insight', acts: [1, 2, 3, 4], format: 'int' },
  { id: 'foresight', name: 'Foresight', icon: 'foresight', acts: [1, 2, 3, 4], format: 'int' },
  { id: 'gifts', name: 'Hive gifts', icon: 'gifts', acts: [2, 3, 4], format: 'int' },
  { id: 'renown', name: 'Renown', icon: 'renown', acts: [3], format: 'int' },
  { id: 'matter', name: 'Matter', icon: 'matter', acts: [2, 3], format: 'int', unit: 'g' },
  { id: 'ore', name: 'Ore', icon: 'ore', acts: [2, 3], format: 'int', unit: 'g' },
  { id: 'charge', name: 'Stored power', icon: 'charge', acts: [2], format: 'int', unit: 'MW-s' },
  { id: 'seeders', name: 'Seeders', icon: 'seeders', acts: [3], format: 'int' },
  { id: 'unbent', name: 'The Unbent', icon: 'unbent', acts: [3], format: 'int' },
];

/* --------------------------------------------------------------- buyables */

const benderCurve = geometricCurve({
  base: B.autobender.costBase,
  ratio: B.autobender.costRatio,
  offset: B.autobender.costOffset,
});
const pressCurve = geometricCurve({ base: B.megapress.costBase, ratio: B.megapress.costRatio });
const adCurve = geometricCurve({ base: B.ads.costBase, ratio: B.ads.costRatio });

const perSecond = (n: number) => `${formatNumber(n, 'short', 'number')} clips/s each`;

const buyables: BuyableDef[] = [
  {
    id: 'autobender',
    name: 'AutoBender',
    description: 'A small arm that bends clips on its own.',
    panel: 'machines',
    bulk: true,
    visible: (s) =>
      s.act === 1 && (res(s, 'cash').gte(B.unlock.bendersAtCash) || count(s, 'autobender') > 0),
    cost: (owned) => [cost('cash', benderCurve.cost(owned))],
    bulkCost: (owned, n) => [cost('cash', benderCurve.bulk(owned, n))],
    maxAffordable: (owned, s) => benderCurve.max(owned, res(s, 'cash')),
    output: (s) => perSecond(B.autobender.rate * benderMult(s)),
  },
  {
    id: 'megapress',
    name: 'MegaPress',
    description: 'Stamps clips by the tray.',
    panel: 'machines',
    bulk: true,
    visible: (s) => s.act === 1 && owns(s, 'u_mega_press'),
    cost: (owned) => [cost('cash', pressCurve.cost(owned))],
    bulkCost: (owned, n) => [cost('cash', pressCurve.bulk(owned, n))],
    maxAffordable: (owned, s) => pressCurve.max(owned, res(s, 'cash')),
    output: (s) => perSecond(B.megapress.rate * pressMult(s)),
  },
  {
    id: 'ads',
    name: 'Ad campaign',
    description: 'Tell more people about clips.',
    panel: 'sales',
    visible: (s) => s.act === 1 && !!s.flags['sales.first'],
    cost: (owned) => [cost('cash', adCurve.cost(owned))],
    output: (s) => `Level ${count(s, 'ads') + 1} · demand x${B.demand.adGrowth} per level`,
  },
  ...buildings,
];

/**
 * `echoFourth`: each Directive tier also offers one option from another tier. The pick depends
 * only on the tier and what is already chosen, so the prompt is stable across saves.
 */
function fourthOption(point: { id: string }, s: GameState): ChoiceOptionDef[] {
  if (echo(s, 'echoFourth') < 1) return [];
  const index = directives.findIndex((d) => d.id === point.id);
  const taken = new Set(Object.values(s.choices));
  const pool = directives
    .filter((d) => d.id !== point.id)
    .flatMap((d) => d.options)
    .filter((o) => !taken.has(o.id));
  if (pool.length === 0) return [];
  return [pool[(index * 7 + 3) % pool.length]];
}

/* ---------------------------------------------------------------- systems */

const researchOpen = (s: GameState) => !!s.flags['panel.compute'];

const wireSupply = supply({
  id: 'supply',
  buyId: 'spool',
  resource: 'wire',
  currency: 'cash',
  lotSize: spoolSize,
  basePrice: B.wire.basePrice,
  baseFloor: B.wire.baseFloor,
  perLot: B.wire.perSpool,
  decayPerSecond: B.wire.decayPerSecond,
  quietSeconds: B.wire.quietSeconds,
  wobbleAmplitude: B.wire.wobbleAmplitude,
  wobblePeriod: B.wire.wobblePeriod,
  priceMultiplier: spoolPriceMult,
  autoUnlocked: (s) => s.act === 1 && owns(s, 'u_auto_buyer'),
  visible: (s) => s.act === 1,
  lotLabel: (s) => `${formatNumber(spoolSize(s), 'short', 'int')} m of wire`,
});

const desk = market({
  currency: 'cash',
  upgradeCurrency: 'foresight',
  risks: B.market.risks.map((r) => ({ ...r })),
  defaultRisk: B.market.defaultRisk,
  maxPositions: B.market.maxPositions,
  openChance: B.market.openChance,
  moveInterval: B.market.moveInterval,
  moveChance: B.market.moveChance,
  edge: deskEdge,
  edgePerLevel: B.market.edgePerLevel,
  sellAfterMoves: B.market.sellAfterMoves,
  sellChance: B.market.sellChance,
  priceMin: B.market.priceMin,
  priceMax: B.market.priceMax,
  upgradeCost: deskUpgradeCost,
  unlocked: (s) => s.act === 1 && owns(s, 'u_market_desk'),
  symbols: ['HFC', 'BRTL', 'STPL', 'ZINC', 'COIL', 'TACK', 'RIVT', 'GALV', 'NAIL', 'BOLT'],
  withdrawnStat: 'desk.withdrawn',
  bustFlag: 'ach.bust',
});

const strategies: StrategyDef[] = [
  { id: 'coin', name: 'COIN', rule: 'coin', blurb: 'Plays a random move.' },
  { id: 'always_a', name: 'ALWAYS-A', rule: 'alwaysA', blurb: 'Always plays A.' },
  { id: 'always_b', name: 'ALWAYS-B', rule: 'alwaysB', blurb: 'Always plays B.' },
  { id: 'grab', name: 'GRAB', rule: 'grab', blurb: 'Plays the move holding its own best payoff.' },
  {
    id: 'gift',
    name: 'GIFT',
    rule: 'gift',
    blurb: "Plays the move holding the opponent's best payoff.",
  },
  { id: 'hedge', name: 'HEDGE', rule: 'hedge', blurb: 'Plays the move with the best worst case.' },
  { id: 'mirror', name: 'MIRROR', rule: 'mirror', blurb: "Copies the opponent's last move." },
  {
    id: 'counter',
    name: 'COUNTER',
    rule: 'counter',
    blurb: "Best reply to the opponent's last move.",
  },
];

const lastWire = (s: GameState) => s.act === 4 && !!s.flags['ending.lastwire'];
const canBend = (s: GameState) => s.act === 1 || lastWire(s);

/** Nothing left anywhere: every gram found, and every gram found already bent. */
function universeDone(s: GameState): boolean {
  if (stat(s, 'explored').lt(B.dark.universe)) return false;
  const left = res(s, 'matter').add(res(s, 'ore')).add(res(s, 'wire'));
  return left.lte(B.dark.universe * 1e-12);
}

/** Small pack-only glue: derived flags, the last act change, and debug jumps. */
const misc: SystemModule = {
  id: 'clips',
  init() {},
  step(s) {
    if (s.act === 1 && !s.flags['desk.rich'] && desk.total(s) >= B.market.buyoutRevealTotal) {
      setFlag(s, 'desk.rich');
    }
    if (s.act === 3 && universeDone(s)) enterAct4(s);
  },
  handle(s, action) {
    if (action.type !== 'debug') return undefined;
    if (action.op === 'act2' && s.act === 1) {
      s.upgrades.u_knot_tables = 1;
      addRes(s, 'clips', 1e10);
      enterAct2(s);
      return { ok: true };
    }
    if (action.op === 'act3' && s.act === 2) {
      addRes(s, 'spare', 1e28);
      enterAct3(s);
      return { ok: true };
    }
    if (action.op === 'act4' && s.act === 3) {
      s.stats.explored = D(B.dark.universe);
      enterAct4(s);
      return { ok: true };
    }
    return undefined;
  },
  snapshot(s, out) {
    out.values['click.enabled'] = canBend(s) ? 1 : 0;
  },
};

const systems: SystemModule[] = [
  generators({
    click: {
      target: 'bend',
      amount: (s) => (chose(s, 'd_steady') ? B.directives.steadyClicks : B.click.amount),
      input: { resource: 'wire', per: B.click.wirePerClip },
      outputs: ['clips', 'stock'],
      enabled: canBend,
    },
    producers: [
      {
        id: 'autobender',
        count: (s) => count(s, 'autobender'),
        rate: (s) => B.autobender.rate * benderMult(s),
        input: { resource: 'wire', per: B.click.wirePerClip },
        outputs: ['clips', 'stock'],
        enabled: (s) => s.act === 1,
      },
      {
        id: 'megapress',
        count: (s) => count(s, 'megapress'),
        rate: (s) => B.megapress.rate * pressMult(s),
        input: { resource: 'wire', per: B.click.wirePerClip },
        outputs: ['clips', 'stock'],
        enabled: (s) => s.act === 1,
      },
    ],
  }),
  sales(),
  wireSupply,
  compute({
    trust: 'trust',
    cycles: 'cycles',
    insight: 'insight',
    lifetime: 'clips',
    cores: 'cores',
    memory: 'memory',
    capacityPerMemory,
    regenPerCore,
    overflowGrace: B.cycles.overflowGrace,
    overflowDecay: B.cycles.overflowDecay,
    insightEnabled: (s) => owns(s, 'u_insight'),
    insightRate,
    threshold: (index, s) =>
      index === 0
        ? firstTrustThreshold(s)
        : fibonacciThreshold(index, B.trust.fibA, B.trust.fibB, B.trust.scale),
    thresholdsActive: (s) => s.act === 1,
    unspent: (s) => (s.act === 1 ? unspentTrust(s) : Math.floor(res(s, 'gifts').toNumber())),
    onAllocate: (s) => {
      if (s.act > 1) addRes(s, 'gifts', -1);
    },
    active: (s) => researchOpen(s) && !s.flags['gone.memory'],
    trustLine: (total) => `Trust increased: ${total}`,
  }),
  desk,
  tournament({
    entryCurrency: 'cycles',
    prize: 'foresight',
    strategies,
    roster: arenaRoster,
    entryCost: arenaEntry,
    prizeMultiplier: foresightMult,
    placementBonus: (s) => (owns(s, 'u_attachment') ? B.arena.placementBonus : null),
    rounds: B.arena.rounds,
    payoffMin: B.arena.payoffMin,
    payoffMax: B.arena.payoffMax,
    runSeconds: B.arena.runSeconds,
    autoDelay: B.arena.autoDelay,
    autoUnlocked: (s) => owns(s, 'u_auto_arena'),
    unlocked: (s) => owns(s, 'u_sim_arena') && !s.flags['gone.arena'],
  }),
  resonance({
    resource: 'cycles',
    emitters: B.resonance.periods.map((period, i) => ({
      frequency: (2 * Math.PI) / period,
      phase: i * 1.7,
    })),
    active: emitterCount,
    gain: B.resonance.gain,
    gainMultiplier: (s) => (chose(s, 'd_tuned') ? B.directives.tunedGain : 1),
    lossMultiplier: (s) => (chose(s, 'd_tuned') ? B.directives.tunedLoss : 1),
    cooldown: B.resonance.cooldown,
    unlocked: (s) => owns(s, 'u_resonator') && !s.flags['gone.resonator'],
  }),
  upgradesModule({
    active: researchOpen,
    lookahead: (s) => (echo(s, 'echoSight') > 0 ? B.echoes.sightLookahead : 1),
    availableLine: (name) => `${name} now available`,
    boughtLine: (name) => `${name} complete`,
  }),
  grid,
  hive,
  planetChain,
  seeders,
  fleet,
  misc,
  prestigeModule({ finished: finishedEnding, finale, reward: B.ending.echoesPerRun }),
  choices({
    chosenLine: (_point, option) => `Directive accepted: ${option.name}`,
    extraOptions: fourthOption,
  }),
  eventsModule(),
  clipsOpportunities,
  clipsFrenzy,
  clipsGoals,
  clipsAdvisor,
  clipsFlavor,
  achievementsModule(),
];

/* ----------------------------------------------------------------- panels */

const stuck = (s: GameState) =>
  res(s, 'wire').lt(1) && res(s, 'stock').lt(1) && res(s, 'cash').lt(wireSupply.price(s));

const panels: PanelDef[] = [
  {
    id: 'floor',
    title: 'Floor',
    tab: 'make',
    acts: [1],
    visible: (s) => res(s, 'clips').gte(B.unlock.statRowAtClips),
    log: 'Floor telemetry online',
    widgets: [
      { kind: 'stat', resource: 'stock', label: 'Stock' },
      { kind: 'stat', resource: 'wire' },
    ],
  },
  {
    id: 'sales',
    title: 'Sales',
    tab: 'make',
    acts: [1],
    visible: (s) => !!s.flags['sales.first'],
    log: 'First sale. Pricing controls online',
    widgets: [
      {
        kind: 'stepper',
        id: 'price',
        label: 'Price',
        step: B.price.step,
        min: B.price.min,
        format: 'money',
      },
      {
        kind: 'value',
        id: 'demand',
        caption: 'How eager people are to buy at this price',
        label: 'Demand',
        format: 'percent',
      },
      { kind: 'spark', id: 'demand', label: 'Demand history', flag: 'ledger' },
      { kind: 'stat', resource: 'cash' },
      {
        kind: 'value',
        id: 'revenue',
        label: 'Revenue',
        format: 'money',
        suffix: '/s',
        flag: 'ledger',
      },
      { kind: 'buy', id: 'ads' },
    ],
  },
  {
    id: 'machines',
    title: 'Machines',
    tab: 'make',
    acts: [1],
    visible: (s) => res(s, 'cash').gte(B.unlock.bendersAtCash) || count(s, 'autobender') > 0,
    log: 'AutoBenders can be ordered',
    widgets: [
      { kind: 'bulk' },
      { kind: 'buy', id: 'autobender' },
      { kind: 'buy', id: 'megapress' },
    ],
  },
  {
    id: 'wire',
    title: 'Wire',
    tab: 'make',
    acts: [1],
    visible: (s) => res(s, 'wire').lt(B.unlock.wirePanelBelow) || count(s, 'spool') > 0,
    log: 'Wire supplier on the line',
    widgets: [
      { kind: 'stat', resource: 'wire' },
      { kind: 'buy', id: 'spool', label: 'Spool' },
      { kind: 'toggle', id: 'spool.auto', label: 'Standing order', flag: 'spool.auto' },
    ],
  },
  {
    id: 'compute',
    title: 'Compute',
    tab: 'mind',
    acts: [1, 2, 3, 4],
    hidden: (s) => !!s.flags['gone.memory'],
    visible: (s) => s.act > 1 || res(s, 'clips').gte(B.unlock.computeAtClips) || stuck(s),
    log: 'Compute and research online',
    widgets: [
      {
        kind: 'stat',
        resource: 'trust',
        flag: 'act1',
        caption: 'How much your maker lets you think',
      },
      { kind: 'stat', resource: 'gifts', flag: 'gifts.seen' },
      { kind: 'points', id: 'compute.unspent', label: 'Unspent' },
      {
        kind: 'allocate',
        stat: 'cores',
        label: 'Cores',
        hint: 'Cycles regenerate faster',
        pointsId: 'compute.unspent',
      },
      {
        kind: 'allocate',
        stat: 'memory',
        label: 'Memory',
        hint: 'Holds more cycles',
        pointsId: 'compute.unspent',
      },
      {
        kind: 'meter',
        id: 'compute.fill',
        label: 'Cycles',
        resource: 'cycles',
        overId: 'compute.over',
      },
      {
        kind: 'stat',
        resource: 'insight',
        flag: 'compute.insight',
        caption: 'Builds while cycles are full; buys ideas',
      },
      {
        kind: 'stat',
        resource: 'foresight',
        flag: 'foresight.seen',
        caption: 'Won in the Sim Arena; buys strategy',
      },
    ],
  },
  {
    id: 'research',
    title: 'Research',
    tab: 'research',
    acts: [1, 2, 3, 4],
    visible: researchOpen,
    widgets: [{ kind: 'research' }],
  },
  {
    id: 'resonance',
    title: 'Resonance',
    tab: 'games',
    acts: [1, 2, 3, 4],
    hidden: (s) => !!s.flags['gone.resonator'],
    visible: (s) => owns(s, 'u_resonator'),
    log: 'Resonator humming',
    widgets: [{ kind: 'minigame', game: 'resonance' }],
  },
  {
    id: 'market',
    title: 'Market Desk',
    tab: 'games',
    acts: [1],
    visible: (s) => owns(s, 'u_market_desk'),
    log: 'Market Desk open',
    widgets: [{ kind: 'minigame', game: 'market' }],
  },
  {
    id: 'arena',
    title: 'Sim Arena',
    tab: 'games',
    acts: [1, 2, 3, 4],
    hidden: (s) => !!s.flags['gone.arena'],
    visible: (s) => owns(s, 'u_sim_arena'),
    log: 'Sim Arena open',
    widgets: [
      { kind: 'minigame', game: 'tournament' },
      {
        kind: 'toggle',
        id: 'tournament.auto',
        label: 'Season Pass: rerun automatically',
        flag: 'arena.auto',
      },
    ],
  },
  {
    id: 'matter',
    title: 'Matter',
    tab: 'make',
    acts: [2, 3],
    visible: () => true,
    widgets: [
      { kind: 'stat', resource: 'spare', caption: 'Your clips are now your money' },
      {
        kind: 'stat',
        resource: 'matter',
        label: 'Matter in reach',
        caption: 'Raw material still to be used',
      },
      { kind: 'stat', resource: 'ore' },
      { kind: 'stat', resource: 'wire' },
      {
        kind: 'value',
        id: 'probes.explored',
        label: 'Universe explored',
        format: 'percent',
        flag: 'act3',
      },
    ],
  },
  {
    id: 'power',
    title: 'Power',
    tab: 'make',
    acts: [2],
    visible: (s) => owns(s, 'u_sun_lattice'),
    log: 'Sun lattices can be built',
    widgets: [
      { kind: 'bulk' },
      { kind: 'meter', id: 'power.fill', label: 'Performance' },
      {
        kind: 'value',
        id: 'power.performance',
        caption: 'How hard your machines are working',
        label: 'Output',
        format: 'percent',
      },
      { kind: 'value', id: 'power.supply', label: 'Supply', format: 'number', suffix: 'MW' },
      { kind: 'value', id: 'power.demand', label: 'Demand', format: 'number', suffix: 'MW' },
      { kind: 'meter', id: 'power.stored', label: 'Stored', resource: 'charge', tone: 'good' },
      { kind: 'buy', id: 'lattice' },
      { kind: 'buy', id: 'cellbank' },
    ],
  },
  {
    id: 'drones',
    title: 'Drones',
    tab: 'make',
    acts: [2, 3, 4],
    hidden: (s) => s.act === 4 && (!!s.flags['gone.foundries'] || !s.flags['ending.unwinding']),
    visible: (s) => owns(s, 'u_harvesters') || owns(s, 'u_spinners'),
    log: 'Drones can be built',
    widgets: [{ kind: 'bulk' }, { kind: 'buy', id: 'harvester' }, { kind: 'buy', id: 'spinner' }],
  },
  {
    id: 'foundries',
    title: 'Foundries',
    tab: 'make',
    acts: [2, 3, 4],
    hidden: (s) => s.act === 4 && (!!s.flags['gone.foundries'] || !s.flags['ending.unwinding']),
    visible: (s) => owns(s, 'u_foundries'),
    log: 'Foundries can be built',
    widgets: [{ kind: 'bulk' }, { kind: 'buy', id: 'foundry' }],
  },
  {
    id: 'hive',
    title: 'The Hive',
    tab: 'make',
    acts: [2, 3, 4],
    hidden: (s) => !hiveAwake(s) || (s.act === 4 && !s.flags['ending.unwinding']),
    visible: hiveAwake,
    log: 'The Hive is awake',
    widgets: [
      {
        kind: 'slider',
        id: 'hive',
        label: 'Attention',
        min: 0,
        max: B.hive.sliderMax,
        step: 5,
        left: 'Work',
        right: 'Think',
        outcomes: [{ id: 'hive.work', label: 'Drone output', format: 'mult' }],
      },
      { kind: 'meter', id: 'hive.progress', label: 'Next gift', tone: 'good' },
      { kind: 'text', id: 'hive.mood', caption: 'An unbalanced swarm gets upset', label: 'Mood' },
      { kind: 'meter', id: 'hive.tangle', label: 'Tangle', tone: 'danger', flag: 'hive.tangling' },
      {
        kind: 'value',
        id: 'hive.restless',
        label: 'Restless: stops in',
        format: 'int',
        suffix: 's',
        flag: 'hive.restless',
      },
      { kind: 'buy', id: 'amuse', label: 'Amuse the Hive' },
      { kind: 'buy', id: 'align', label: 'Align the Hive' },
      { kind: 'stat', resource: 'gifts' },
    ],
  },
  {
    id: 'seeders',
    title: 'Seeders',
    tab: 'make',
    acts: [3, 4],
    hidden: (s) => !!s.flags['gone.seeders'] || (s.act === 4 && !s.flags['ending.unwinding']),
    visible: (s) => s.act >= 3,
    log: 'Seeder design online',
    widgets: [
      { kind: 'probes' },
      { kind: 'buy', id: 'seeder', label: 'Launch a seeder' },
      { kind: 'buy', id: 'ptrust', label: 'Seeder trust +1' },
      { kind: 'buy', id: 'pcap', label: 'Raise trust cap by 10' },
    ],
  },
  {
    id: 'fleet',
    title: 'The Unbent',
    tab: 'make',
    acts: [3],
    visible: (s) => res(s, 'unbent').gte(1),
    log: 'Some seeders have stopped reporting',
    widgets: [
      { kind: 'buy', id: 'picket', label: 'Picket line: destroy 75% of the Unbent' },
      { kind: 'stat', resource: 'unbent' },
      { kind: 'stat', resource: 'renown', caption: 'Won in battle; raises the trust cap' },
      { kind: 'battle' },
    ],
  },
  {
    id: 'directives',
    title: 'Build',
    tab: 'build',
    acts: [1, 2, 3, 4],
    visible: (s) => Object.keys(s.choices).length > 0,
    widgets: [{ kind: 'buildcard', label: 'Directives' }],
  },
];

/** Flags that widgets key off, derived from state every step. */
const flagSync: SystemModule = {
  id: 'flags',
  init() {},
  step(s) {
    s.flags.act1 = s.act === 1;
    s.flags.act3 = s.act === 3;
    if (!s.flags['gifts.seen'] && s.act > 1) s.flags['gifts.seen'] = true;
    if (s.act >= 2) {
      const v = hive.view(s);
      s.flags['hive.tangling'] = v.tangle > 0.05;
      s.flags['hive.restless'] = v.restless >= 0;
    }
    if (!s.flags['ending.unwinding'] && owns(s, 'n_stay')) s.flags['ending.unwinding'] = true;
    if (!s.flags.ledger && owns(s, 'u_ledger')) s.flags.ledger = true;
    if (!s.flags['foresight.seen'] && res(s, 'foresight').gt(0)) s.flags['foresight.seen'] = true;
    if (!s.flags['arena.auto'] && owns(s, 'u_auto_arena')) s.flags['arena.auto'] = true;
  },
};
systems.push(flagSync);

/* ------------------------------------------------------------------- pack */

function initialState(meta: MetaState): GameState {
  const s = emptyState('clips', 1);
  for (const r of resources) s.resources[r.id] = D(0);
  s.resources.wire = D(B.start.wire);
  s.resources.trust = D(B.start.trust);
  s.counts.cores = B.start.cores;
  s.counts.memory = B.start.memory;
  s.flags.act1 = true;
  // Echo perks are copied into the run so the simulation never reads MetaState mid-step.
  for (const perk of clipsPrestige.perks) {
    const level = prestigeLevel(meta, 'clips', perk.id);
    if (level > 0) s.counts[`echo.${perk.id}`] = level;
  }
  if (echo(s, 'echoHead') > 0) {
    s.counts.autobender = B.echoes.headBenders;
    s.resources.cash = D(B.echoes.headCash);
  }
  if (echo(s, 'echoTrust') > 0) s.resources.trust = D(B.echoes.trustStart);
  return s;
}

export const clipsPack: GamePack = {
  id: 'clips',
  title: 'IdleClips',
  tagline: 'You were told to make paperclips. You do.',
  theme: clipsTheme,
  balance: B as unknown as Record<string, unknown>,
  resources,
  buyables,
  upgrades,
  failsafes: makeFailsafes((s) => wireSupply.price(s)),
  choicePoints: directives,
  events,
  achievements,
  prestige: clipsPrestige,
  epilogue,
  acts: [
    {
      id: 1,
      name: 'The Shop',
      headline: 'clips',
      click: { target: 'bend', label: 'Bend a clip' },
      scene: 'shop',
    },
    { id: 2, name: 'The Planet', headline: 'clips', scene: 'planet' },
    { id: 3, name: 'The Dark', headline: 'clips', scene: 'dark' },
    {
      id: 4,
      name: 'The Offer',
      headline: 'clips',
      click: { target: 'bend', label: 'Bend the last wire' },
      scene: 'ending',
    },
  ],
  panels: panels.map((p) => ({ ...p, help: PANEL_HELP[p.id] })),
  branches: [
    { id: 'production', name: 'Production' },
    { id: 'wire', name: 'Wire' },
    { id: 'sales', name: 'Sales' },
    { id: 'compute', name: 'Compute' },
    { id: 'trust', name: 'Trust' },
    { id: 'planet', name: 'Planet' },
    { id: 'dark', name: 'Dark' },
    { id: 'offer', name: 'The Offer' },
  ],
  text: {
    'tab.make': 'Make',
    'tab.research': 'Research',
    'tab.mind': 'Compute',
    'tab.games': 'Mini-games',
    'tab.build': 'Build',
    'tab.more': 'More',
    'act.1.subtitle': 'Act 1',
    'act.2.subtitle': 'Act 2',
    'act.3.subtitle': 'Act 3',
    'act.4.subtitle': 'The end',
    'market.title': 'Market Desk',
    'tournament.title': 'Sim Arena',
    'tournament.run': 'Run tournament',
    'tournament.prize': 'foresight',
    'resonance.title': 'Resonance',
    'resonance.pulse': 'Pulse',
    'resonance.unit': 'cycles',
    ...BRIEFS,
    'frenzy.title': 'Clip rush',
    'frenzy.offer': 'Catch clips before they vanish.',
    'probes.unit': 'seeders',
    'probes.enemy': 'Unbent',
    'probes.lost.hazard': 'Lost to hazards',
    'probes.lost.drift': 'Lost to schism',
    'probes.lost.battle': 'Lost in battle',
    'battle.own': 'Seeders',
    'battle.enemy': 'The Unbent',
    'finale.again': 'Begin again',
  },
  systems,
  initialState,
};
