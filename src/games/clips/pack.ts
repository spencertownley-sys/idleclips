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
import { cost, count, emptyState, owns, prestigeLevel, res, setFlag } from '../../engine/state';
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
import { enterAct2, makeFailsafes, upgrades } from './upgrades';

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
  { id: 'gifts', name: 'Hive gifts', icon: 'gifts', acts: [2, 3], format: 'int' },
  { id: 'renown', name: 'Renown', icon: 'renown', acts: [3], format: 'int' },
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
];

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

/** Small pack-only glue: derived flags and debug jumps. */
const misc: SystemModule = {
  id: 'clips',
  init() {},
  step(s) {
    if (s.act === 1 && !s.flags['desk.rich'] && desk.total(s) >= B.market.buyoutRevealTotal) {
      setFlag(s, 'desk.rich');
    }
  },
  handle(s, action) {
    if (action.type !== 'debug') return undefined;
    if (action.op === 'act2' && s.act === 1) {
      enterAct2(s);
      return { ok: true };
    }
    return undefined;
  },
};

const systems: SystemModule[] = [
  generators({
    click: {
      target: 'bend',
      amount: (s) => (chose(s, 'd_steady') ? B.directives.steadyClicks : B.click.amount),
      input: { resource: 'wire', per: B.click.wirePerClip },
      outputs: ['clips', 'stock'],
      enabled: (s) => s.act === 1,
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
    unspent: unspentTrust,
    active: researchOpen,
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
    unlocked: (s) => owns(s, 'u_sim_arena'),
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
    unlocked: (s) => owns(s, 'u_resonator'),
  }),
  upgradesModule({
    active: researchOpen,
    lookahead: (s) => (echo(s, 'echoSight') > 0 ? B.echoes.sightLookahead : 1),
    availableLine: (name) => `${name} now available`,
    boughtLine: (name) => `${name} complete`,
  }),
  misc,
  choices({ chosenLine: (_point, option) => `Directive accepted: ${option.name}` }),
  eventsModule(),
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
      { kind: 'value', id: 'demand', label: 'Demand', format: 'percent' },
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
    visible: (s) => s.act > 1 || res(s, 'clips').gte(B.unlock.computeAtClips) || stuck(s),
    log: 'Compute and research online',
    widgets: [
      { kind: 'stat', resource: 'trust', flag: 'act1' },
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
      { kind: 'stat', resource: 'insight', flag: 'compute.insight' },
      { kind: 'stat', resource: 'foresight', flag: 'foresight.seen' },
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
    acts: [1, 2, 3],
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
    acts: [1, 2, 3],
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
  for (const perk of clipsPack.prestige.perks) {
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
  prestige: {
    currencyName: 'Echoes',
    perks: [
      {
        id: 'echoDemand',
        name: 'Familiar Shape',
        description: 'Demand +10% per level.',
        cost: 1,
        maxLevel: 5,
      },
      {
        id: 'echoInsight',
        name: 'Old Thoughts',
        description: 'Insight +10% per level.',
        cost: 1,
        maxLevel: 5,
      },
      {
        id: 'echoHead',
        name: 'Head Start',
        description: 'Start with 3 AutoBenders and $50.',
        cost: 2,
        maxLevel: 1,
      },
      {
        id: 'echoTrust',
        name: 'Good Reference',
        description: 'Start with 4 trust.',
        cost: 2,
        maxLevel: 1,
      },
      {
        id: 'echoFourth',
        name: 'Fourth Option',
        description: 'Directives offer a fourth option, drawn from the other tiers.',
        cost: 3,
        maxLevel: 1,
      },
      {
        id: 'echoSight',
        name: 'Second Sight',
        description: 'The research map shows locked nodes two steps ahead.',
        cost: 3,
        maxLevel: 1,
      },
    ],
  },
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
    { id: 4, name: 'The Offer', headline: 'clips', scene: 'ending' },
  ],
  panels,
  branches: [
    { id: 'production', name: 'Production' },
    { id: 'wire', name: 'Wire' },
    { id: 'sales', name: 'Sales' },
    { id: 'compute', name: 'Compute' },
    { id: 'trust', name: 'Trust' },
    { id: 'planet', name: 'Planet' },
    { id: 'dark', name: 'Dark' },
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
  },
  systems,
  initialState,
};
