import { fibonacciThreshold, geometricCurve } from '../../engine/costs';
import { D, formatNumber } from '../../engine/decimal';
import { achievements as achievementsModule } from '../../engine/modules/achievements';
import { choices } from '../../engine/modules/choices';
import { compute } from '../../engine/modules/compute';
import { events as eventsModule } from '../../engine/modules/events';
import { generators } from '../../engine/modules/generators';
import { prestige as prestigeModule } from '../../engine/modules/prestige';
import { resonance } from '../../engine/modules/resonance';
import { supply } from '../../engine/modules/supply';
import { tournament, type StrategyDef } from '../../engine/modules/tournament';
import { upgrades as upgradesModule } from '../../engine/modules/upgrades';
import {
  addRes,
  cost,
  count,
  emptyState,
  owns,
  prestigeLevel,
  res,
  stat,
} from '../../engine/state';
import type {
  BuyableDef,
  ChoiceOptionDef,
  ChoicePointDef,
  GamePack,
  GameState,
  MetaState,
  PanelDef,
  ResourceDef,
  SystemModule,
} from '../../engine/types';
import { achievements } from './achievements';
import { verdantFlavor } from './flavor';
import { verdantAdvisor } from './advice';
import { verdantGoals, verdantOpportunities } from './engage';
import { enterAct2, enterAct3, enterAct4 } from './acts';
import {
  almanacMult,
  B,
  beaconLevel,
  beaconMult,
  boon,
  capacityPerRing,
  dreamRate,
  firstGoodwillThreshold,
  growthMult,
  heirloom,
  mirrorCount,
  rackMult,
  reachShare,
  regenPerRoot,
  runPriceMult,
  runSize,
  tableEntry,
  tableRoster,
  towerMult,
  unspentGoodwill,
} from './balance';
import { boons } from './boons';
import { machines } from './buildings';
import { epilogue, finale, finishedEnding } from './ending';
import { events } from './events';
import { verdantPrestige } from './prestige';
import { library } from './systems/library';
import { seasons } from './systems/seasons';
import { shareDial } from './systems/shareDial';
import { verdantTheme } from './theme';
import { makeFailsafes, upgrades } from './upgrades';
import { arks, fronts, light, mycelium, myceliumAwake, thawChain } from './world';
import { PANEL_HELP } from './help';

/* -------------------------------------------------------------- resources */

const resources: ResourceDef[] = [
  { id: 'sprouts', name: 'Sprouts', icon: 'sprouts', acts: [1, 2, 3, 4], format: 'int' },
  { id: 'nursery', name: 'Nursery', icon: 'nursery', acts: [1], format: 'int' },
  { id: 'canopy', name: 'Canopy', icon: 'canopy', acts: [1], format: 'int' },
  { id: 'water', name: 'Water', icon: 'water', acts: [1, 4], format: 'int', unit: 'L' },
  { id: 'supplies', name: 'Supplies', icon: 'supplies', acts: [1], format: 'int' },
  { id: 'goodwill', name: 'Goodwill', icon: 'goodwill', acts: [1], format: 'int', precious: true },
  { id: 'sap', name: 'Sap', icon: 'sap', acts: [1, 2, 3, 4], format: 'int' },
  { id: 'dreams', name: 'Dreams', icon: 'dreams', acts: [1, 2, 3, 4], format: 'int' },
  { id: 'almanac', name: 'Almanac', icon: 'almanac', acts: [1, 2, 3, 4], format: 'int' },
  { id: 'spores', name: 'Spores', icon: 'spores', acts: [2, 3, 4], format: 'int' },
  { id: 'biomass', name: 'Biomass', icon: 'biomass', acts: [2, 3], format: 'int', unit: 'kg' },
  { id: 'ice', name: 'Ice', icon: 'ice', acts: [2, 3], format: 'int', unit: 'L' },
  { id: 'meltwater', name: 'Meltwater', icon: 'meltwater', acts: [2], format: 'int', unit: 'L' },
  { id: 'soil', name: 'Soil', icon: 'soil', acts: [2], format: 'int' },
  { id: 'warmth', name: 'Stored warmth', icon: 'warmth', acts: [2], format: 'int', unit: 'u-s' },
  { id: 'arks', name: 'Arks', icon: 'arks', acts: [3], format: 'int' },
  { id: 'wild', name: 'Wild Worlds', icon: 'wild', acts: [3], format: 'int' },
  { id: 'blight', name: 'Blight', icon: 'blight', acts: [3], format: 'int' },
  { id: 'vigor', name: 'Vigor', icon: 'vigor', acts: [3], format: 'int' },
];

/* --------------------------------------------------------------- buyables */

const rackCurve = geometricCurve({
  base: B.rack.costBase,
  ratio: B.rack.costRatio,
  offset: B.rack.costOffset,
});
const towerCurve = geometricCurve({ base: B.tower.costBase, ratio: B.tower.costRatio });
const beaconCurve = geometricCurve({ base: B.beacon.costBase, ratio: B.beacon.costRatio });

const perSecond = (n: number) => `${formatNumber(n, 'short', 'number')} sprouts/s each`;

const buyables: BuyableDef[] = [
  {
    id: 'rack',
    name: 'Grow Rack',
    description: 'A shelf of trays under a lamp.',
    panel: 'racks',
    bulk: true,
    visible: (s) =>
      s.act === 1 && (res(s, 'supplies').gte(B.unlock.racksAtSupplies) || count(s, 'rack') > 0),
    cost: (owned) => [cost('supplies', rackCurve.cost(owned))],
    bulkCost: (owned, n) => [cost('supplies', rackCurve.bulk(owned, n))],
    maxAffordable: (owned, s) => rackCurve.max(owned, res(s, 'supplies')),
    output: (s) => perSecond(B.rack.rate * rackMult(s) * growthMult(s)),
  },
  {
    id: 'tower',
    name: 'Hydro Tower',
    description: 'Racks stacked to the ceiling, fed by pumps.',
    panel: 'racks',
    bulk: true,
    visible: (s) => s.act === 1 && owns(s, 'v_hydro_towers'),
    cost: (owned) => [cost('supplies', towerCurve.cost(owned))],
    bulkCost: (owned, n) => [cost('supplies', towerCurve.bulk(owned, n))],
    maxAffordable: (owned, s) => towerCurve.max(owned, res(s, 'supplies')),
    output: (s) => perSecond(B.tower.rate * towerMult(s) * growthMult(s)),
  },
  {
    id: 'beacon',
    name: 'Beacon',
    description: 'A light on the hill. More people find their way to the vault.',
    panel: 'share',
    visible: (s) => s.act === 1 && !!s.flags['shared.first'],
    cost: (owned) => [cost('supplies', beaconCurve.cost(owned))],
    output: (s) =>
      `Level ${beaconLevel(s)} · Need x${formatNumber(beaconMult(s), 'short', 'number')}`,
  },
  ...machines,
];

/* ---------------------------------------------------------------- systems */

const researchOpen = (s: GameState) => !!s.flags['panel.mind'];

const waterSupply = supply({
  id: 'water',
  buyId: 'run',
  resource: 'water',
  currency: 'supplies',
  lotSize: runSize,
  basePrice: B.water.basePrice,
  baseFloor: B.water.baseFloor,
  perLot: B.water.perRun,
  decayPerSecond: B.water.decayPerSecond,
  quietSeconds: B.water.quietSeconds,
  wobbleAmplitude: B.water.wobbleAmplitude,
  wobblePeriod: B.water.wobblePeriod,
  priceMultiplier: runPriceMult,
  autoUnlocked: (s) => s.act === 1 && owns(s, 'v_standing_run'),
  visible: (s) => s.act === 1,
  lotLabel: (s) => `${formatNumber(runSize(s), 'short', 'int')} L of water`,
});

/** §4.5 models, in the same order as the IdleClips strategies they share rules with. */
const models: StrategyDef[] = [
  { id: 'guess', name: 'GUESS', rule: 'coin', blurb: 'Guesses at random.' },
  { id: 'clear', name: 'CLEAR', rule: 'alwaysA', blurb: 'Always forecasts clear skies.' },
  { id: 'rain', name: 'RAIN', rule: 'alwaysB', blurb: 'Always forecasts rain.' },
  { id: 'hopeful', name: 'HOPEFUL', rule: 'grab', blurb: 'Forecasts whatever suits itself best.' },
  { id: 'kindly', name: 'KINDLY', rule: 'gift', blurb: 'Forecasts whatever suits the others.' },
  { id: 'wary', name: 'WARY', rule: 'hedge', blurb: 'Forecasts the least bad weather.' },
  { id: 'yesterday', name: 'YESTERDAY', rule: 'mirror', blurb: "Repeats the other's last call." },
  { id: 'contrary', name: 'CONTRARY', rule: 'counter', blurb: "Answers the other's last call." },
];

const lastSprout = (s: GameState) => s.act === 4 && !!s.flags['ending.lastsprout'];
const canPlant = (s: GameState) => s.act === 1 || lastSprout(s);

/**
 * `heirloomThird`: each biome also offers one boon from another biome. The pick depends only on
 * the biome and what is already chosen, so the prompt is stable across saves.
 */
function thirdOption(point: ChoicePointDef, s: GameState): ChoiceOptionDef[] {
  if (heirloom(s, 'heirloomThird') < 1) return [];
  const index = boons.findIndex((b) => b.id === point.id);
  const taken = new Set(Object.values(s.choices));
  const pool = boons
    .filter((b) => b.id !== point.id)
    .flatMap((b) => b.options)
    .filter((o) => !taken.has(o.id));
  if (pool.length === 0) return [];
  return [pool[(index * 7 + 3) % pool.length]];
}

/** Small pack-only glue: the last act change and debug jumps. */
const misc: SystemModule = {
  id: 'verdant',
  init() {},
  step(s) {
    if (s.act === 3 && reachShare(s) >= 1) enterAct4(s);
  },
  handle(s, action) {
    if (action.type !== 'debug') return undefined;
    if (action.op === 'act2' && s.act === 1) {
      addRes(s, 'sprouts', 1e10);
      enterAct2(s);
      return { ok: true };
    }
    if (action.op === 'act3' && s.act === 2) {
      s.stats['ice.melted'] = D(B.thaw.ice);
      addRes(s, 'biomass', 1e28);
      enterAct3(s);
      return { ok: true };
    }
    if (action.op === 'act4' && s.act === 3) {
      s.stats.explored = D(B.sowing.reach);
      enterAct4(s);
      return { ok: true };
    }
    return undefined;
  },
  snapshot(s, out) {
    out.values['click.enabled'] = canPlant(s) ? 1 : 0;
    out.values['arks.reach'] = reachShare(s);
  },
};

const systems: SystemModule[] = [
  seasons(),
  generators({
    click: {
      target: 'germinate',
      amount: () => B.click.amount,
      input: { resource: 'water', per: B.click.waterPerSprout },
      outputs: ['sprouts', 'nursery'],
      enabled: canPlant,
    },
    producers: [
      {
        id: 'rack',
        count: (s) => count(s, 'rack'),
        rate: (s) => B.rack.rate * rackMult(s),
        input: { resource: 'water', per: B.click.waterPerSprout },
        outputs: ['sprouts', 'nursery'],
        enabled: (s) => s.act === 1,
      },
      {
        id: 'tower',
        count: (s) => count(s, 'tower'),
        rate: (s) => B.tower.rate * towerMult(s),
        input: { resource: 'water', per: B.click.waterPerSprout },
        outputs: ['sprouts', 'nursery'],
        enabled: (s) => s.act === 1,
      },
    ],
    multiplier: growthMult,
  }),
  shareDial(),
  waterSupply,
  compute({
    trust: 'goodwill',
    cycles: 'sap',
    insight: 'dreams',
    lifetime: 'sprouts',
    cores: 'roots',
    memory: 'rings',
    capacityPerMemory: capacityPerRing,
    regenPerCore: regenPerRoot,
    overflowGrace: B.sap.overflowGrace,
    overflowDecay: B.sap.overflowDecay,
    insightEnabled: (s) => owns(s, 'v_dreaming'),
    insightRate: dreamRate,
    threshold: (index, s) =>
      index === 0
        ? firstGoodwillThreshold(s)
        : fibonacciThreshold(index, B.goodwill.fibA, B.goodwill.fibB, B.goodwill.scale),
    thresholdsActive: (s) => s.act === 1,
    unspent: (s) => (s.act === 1 ? unspentGoodwill(s) : Math.floor(res(s, 'spores').toNumber())),
    onAllocate: (s) => {
      if (s.act > 1) addRes(s, 'spores', -1);
    },
    active: (s) => researchOpen(s) && !s.flags['gone.memory'],
    trustLine: (total) => `Goodwill: ${total}`,
  }),
  library(),
  tournament({
    entryCurrency: 'sap',
    prize: 'almanac',
    strategies: models,
    roster: tableRoster,
    entryCost: tableEntry,
    prizeMultiplier: almanacMult,
    placementBonus: (s) => (owns(s, 'v_favourite') ? B.table.placementBonus : null),
    rounds: B.table.rounds,
    payoffMin: B.table.payoffMin,
    payoffMax: B.table.payoffMax,
    runSeconds: B.table.runSeconds,
    autoDelay: B.table.autoDelay,
    autoUnlocked: (s) => owns(s, 'v_standing_forecast'),
    unlocked: (s) => owns(s, 'v_weather_table') && !s.flags['gone.arena'],
  }),
  resonance({
    resource: 'sap',
    emitters: B.sunwell.periods.map((period, i) => ({
      frequency: (2 * Math.PI) / period,
      phase: i * 1.3,
    })),
    active: mirrorCount,
    gain: B.sunwell.gain,
    gainMultiplier: (s) => (boon(s, 'b_reef_sun') ? B.boons.sunGain : 1),
    lossMultiplier: (s) => (boon(s, 'b_reef_sun') ? B.boons.sunLoss : 1),
    cooldown: B.sunwell.cooldown,
    unlocked: (s) => owns(s, 'v_sunwell') && !s.flags['gone.resonator'],
  }),
  upgradesModule({
    active: researchOpen,
    availableLine: (name) => `${name} can be researched`,
    boughtLine: (name) => `${name} learned`,
  }),
  light,
  mycelium,
  thawChain,
  arks,
  fronts,
  misc,
  prestigeModule({ finished: finishedEnding, finale, reward: B.ending.heirloomsPerRun }),
  choices({
    chosenLine: (_point, option) => `Boon chosen: ${option.name}`,
    extraOptions: thirdOption,
  }),
  eventsModule(),
  verdantOpportunities,
  verdantGoals,
  verdantAdvisor,
  verdantFlavor,
  achievementsModule(),
];

/* ----------------------------------------------------------------- panels */

const stuck = (s: GameState) =>
  res(s, 'water').lt(1) && res(s, 'nursery').lt(1) && res(s, 'supplies').lt(waterSupply.price(s));

const panels: PanelDef[] = [
  {
    id: 'nursery',
    title: 'Nursery',
    tab: 'make',
    acts: [1],
    visible: (s) => res(s, 'sprouts').gte(B.unlock.statRowAtSprouts),
    log: 'Nursery sensors online',
    widgets: [
      { kind: 'stat', resource: 'nursery' },
      { kind: 'stat', resource: 'canopy' },
      { kind: 'value', id: 'growth', label: 'Growth', format: 'mult' },
      { kind: 'stat', resource: 'water' },
    ],
  },
  {
    id: 'share',
    title: 'Share or plant',
    tab: 'make',
    acts: [1],
    visible: (s) => res(s, 'sprouts').gte(B.unlock.statRowAtSprouts),
    log: 'The valley is asking for food',
    widgets: [
      {
        kind: 'slider',
        id: 'dial',
        label: 'Share',
        min: 0,
        max: 100,
        step: 5,
        left: 'Plant',
        right: 'Share',
        outcomes: [
          { id: 'dial.supplies', label: 'Supplies per minute', format: 'number' },
          { id: 'dial.growth', label: 'Growth in 5 minutes', format: 'mult' },
        ],
      },
      { kind: 'value', id: 'need', label: 'Need', format: 'number', suffix: '/s' },
      { kind: 'stat', resource: 'supplies' },
      { kind: 'buy', id: 'beacon' },
    ],
  },
  {
    id: 'racks',
    title: 'Racks',
    tab: 'make',
    acts: [1],
    visible: (s) => res(s, 'supplies').gte(B.unlock.racksAtSupplies) || count(s, 'rack') > 0,
    log: 'Grow Racks can be built',
    widgets: [{ kind: 'bulk' }, { kind: 'buy', id: 'rack' }, { kind: 'buy', id: 'tower' }],
  },
  {
    id: 'water',
    title: 'Water',
    tab: 'make',
    acts: [1],
    visible: (s) => res(s, 'water').lt(B.unlock.waterPanelBelow) || count(s, 'run') > 0,
    log: 'The well crew will fetch water',
    widgets: [
      { kind: 'stat', resource: 'water' },
      { kind: 'buy', id: 'run', label: 'Water run' },
      { kind: 'toggle', id: 'run.auto', label: 'Standing run', flag: 'run.auto' },
    ],
  },
  {
    id: 'mind',
    title: 'Mind',
    tab: 'mind',
    acts: [1, 2, 3, 4],
    hidden: (s) => !!s.flags['gone.memory'],
    visible: (s) => s.act > 1 || res(s, 'sprouts').gte(B.unlock.mindAtSprouts) || stuck(s),
    log: 'WARDEN begins to think',
    widgets: [
      { kind: 'stat', resource: 'goodwill', flag: 'act1' },
      { kind: 'stat', resource: 'spores', flag: 'spores.seen' },
      { kind: 'points', id: 'compute.unspent', label: 'Unspent' },
      {
        kind: 'allocate',
        stat: 'roots',
        label: 'Roots',
        hint: 'Sap rises faster',
        pointsId: 'compute.unspent',
      },
      {
        kind: 'allocate',
        stat: 'rings',
        label: 'Rings',
        hint: 'Holds more sap',
        pointsId: 'compute.unspent',
      },
      {
        kind: 'meter',
        id: 'compute.fill',
        label: 'Sap',
        resource: 'sap',
        overId: 'compute.over',
      },
      { kind: 'stat', resource: 'dreams', flag: 'dreams.seen' },
      { kind: 'stat', resource: 'almanac', flag: 'almanac.seen' },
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
    id: 'library',
    title: 'Species Library',
    tab: 'games',
    acts: [1, 2, 3, 4],
    visible: (s) => owns(s, 'v_library'),
    log: 'The Species Library is open',
    widgets: [
      { kind: 'value', id: 'biodiversity', label: 'Biodiversity', format: 'mult' },
      { kind: 'custom', key: 'library' },
    ],
  },
  {
    id: 'table',
    title: 'Weather Table',
    tab: 'games',
    acts: [1, 2, 3, 4],
    hidden: (s) => !!s.flags['gone.arena'],
    visible: (s) => owns(s, 'v_weather_table'),
    log: 'The Weather Table is set',
    widgets: [
      { kind: 'minigame', game: 'tournament' },
      {
        kind: 'toggle',
        id: 'tournament.auto',
        label: 'Standing Forecast: rerun automatically',
        flag: 'table.auto',
      },
    ],
  },
  {
    id: 'sunwell',
    title: 'Sunwell',
    tab: 'games',
    acts: [1, 2, 3, 4],
    hidden: (s) => !!s.flags['gone.resonator'],
    visible: (s) => owns(s, 'v_sunwell'),
    log: 'The Sunwell is turning',
    widgets: [{ kind: 'minigame', game: 'resonance' }],
  },
  {
    id: 'planet',
    title: 'The Planet',
    tab: 'make',
    acts: [2, 3],
    visible: () => true,
    widgets: [
      { kind: 'stat', resource: 'biomass' },
      { kind: 'stat', resource: 'ice', label: 'Ice left' },
      { kind: 'stat', resource: 'meltwater', flag: 'act2' },
      { kind: 'stat', resource: 'soil', flag: 'act2' },
      { kind: 'value', id: 'biomes', label: 'Biomes restored', format: 'int', suffix: ' / 12' },
      { kind: 'value', id: 'arks.reach', label: 'Sky reached', format: 'percent', flag: 'act3' },
    ],
  },
  {
    id: 'light',
    title: 'Light',
    tab: 'make',
    acts: [2],
    visible: (s) => owns(s, 'v_mirror_arrays'),
    log: 'Mirror Arrays can be grown',
    widgets: [
      { kind: 'bulk' },
      { kind: 'meter', id: 'power.fill', label: 'Light' },
      { kind: 'value', id: 'power.performance', label: 'Output', format: 'percent' },
      { kind: 'value', id: 'power.supply', label: 'Supply', format: 'number' },
      { kind: 'value', id: 'power.demand', label: 'Demand', format: 'number' },
      { kind: 'meter', id: 'power.stored', label: 'Warmth', resource: 'warmth', tone: 'good' },
      { kind: 'buy', id: 'mirror' },
      { kind: 'buy', id: 'well' },
    ],
  },
  {
    id: 'thaw',
    title: 'Thaw machines',
    tab: 'make',
    acts: [2, 3],
    visible: (s) => owns(s, 'v_thaw_engines') || owns(s, 'v_soil_crawlers'),
    log: 'Thaw machines can be grown',
    widgets: [{ kind: 'bulk' }, { kind: 'buy', id: 'engine' }, { kind: 'buy', id: 'crawler' }],
  },
  {
    id: 'groves',
    title: 'Groves',
    tab: 'make',
    acts: [2, 3],
    hidden: (s) => !!s.flags['gone.groves'],
    visible: (s) => owns(s, 'v_groves'),
    log: 'Groves can be planted',
    widgets: [{ kind: 'bulk' }, { kind: 'buy', id: 'grove' }],
  },
  {
    id: 'mycelium',
    title: 'The Mycelium',
    tab: 'make',
    acts: [2, 3, 4],
    hidden: (s) => !myceliumAwake(s),
    visible: myceliumAwake,
    log: 'Something under the soil is listening',
    widgets: [
      {
        kind: 'slider',
        id: 'mycelium',
        label: 'Attention',
        min: 0,
        max: B.mycelium.sliderMax,
        step: 5,
        left: 'Grow',
        right: 'Listen',
        outcomes: [{ id: 'mycelium.work', label: 'Machine output', format: 'mult' }],
      },
      { kind: 'meter', id: 'mycelium.progress', label: 'Next spores', tone: 'good' },
      { kind: 'text', id: 'mycelium.mood', label: 'Mood' },
      {
        kind: 'meter',
        id: 'mycelium.tangle',
        label: 'Tangle',
        tone: 'danger',
        flag: 'mycelium.tangling',
      },
      { kind: 'buy', id: 'tend', label: 'Tend the tangle' },
      { kind: 'stat', resource: 'spores' },
    ],
  },
  {
    id: 'arks',
    title: 'Arks',
    tab: 'make',
    acts: [3],
    hidden: (s) => !!s.flags['gone.arks'],
    visible: (s) => s.act >= 3,
    log: 'Ark design online',
    widgets: [
      { kind: 'probes', id: 'arks' },
      { kind: 'buy', id: 'ark', label: 'Launch an ark' },
      { kind: 'buy', id: 'atrust', label: 'Ark trust +1' },
      { kind: 'buy', id: 'acap', label: 'Raise trust cap by 10' },
    ],
  },
  {
    id: 'blight',
    title: 'The Blight',
    tab: 'make',
    acts: [3],
    hidden: (s) => !!s.flags['gone.arks'],
    visible: (s) => res(s, 'blight').gte(1) || res(s, 'wild').gte(1),
    log: 'Something grey is spreading between the stars',
    widgets: [
      { kind: 'stat', resource: 'wild' },
      { kind: 'stat', resource: 'blight' },
      { kind: 'stat', resource: 'vigor' },
      { kind: 'battle' },
    ],
  },
  {
    id: 'boons',
    title: 'Build',
    tab: 'build',
    acts: [2, 3, 4],
    visible: (s) => Object.keys(s.choices).length > 0,
    widgets: [{ kind: 'buildcard', label: 'Biome boons' }],
  },
];

/** Flags that widgets key off, derived from state every step. */
const flagSync: SystemModule = {
  id: 'flags',
  init() {},
  step(s) {
    s.flags.act1 = s.act === 1;
    s.flags.act2 = s.act === 2;
    s.flags.act3 = s.act === 3;
    if (!s.flags['shared.first'] && stat(s, 'shared').gt(0)) s.flags['shared.first'] = true;
    if (!s.flags['spores.seen'] && s.act > 1) s.flags['spores.seen'] = true;
    if (!s.flags['dreams.seen'] && owns(s, 'v_dreaming')) s.flags['dreams.seen'] = true;
    if (!s.flags['almanac.seen'] && res(s, 'almanac').gt(0)) s.flags['almanac.seen'] = true;
    if (!s.flags['table.auto'] && owns(s, 'v_standing_forecast')) s.flags['table.auto'] = true;
    if (s.act >= 2) s.flags['mycelium.tangling'] = mycelium.view(s).tangle > 0.05;
  },
  snapshot(s, out) {
    out.values.growth = growthMult(s);
    out.values.biomes = Math.floor(
      Math.min(1, stat(s, 'ice.melted').div(B.thaw.ice).toNumber()) * B.thaw.biomes + 1e-9,
    );
  },
};
systems.push(flagSync);

/* ------------------------------------------------------------------- pack */

function initialState(meta: MetaState): GameState {
  const s = emptyState('verdant', 1);
  for (const r of resources) s.resources[r.id] = D(0);
  s.resources.water = D(B.start.water);
  s.resources.goodwill = D(B.start.goodwill);
  s.counts.roots = B.start.roots;
  s.counts.rings = B.start.rings;
  s.flags.act1 = true;
  // Heirlooms are copied into the run so the simulation never reads MetaState mid-step.
  for (const perk of verdantPrestige.perks) {
    const level = prestigeLevel(meta, 'verdant', perk.id);
    if (level > 0) s.counts[`heir.${perk.id}`] = level;
  }
  if (heirloom(s, 'heirloomSeedbank') > 0) s.counts.species = B.heirlooms.seedbank;
  if (heirloom(s, 'heirloomGoodwill') > 0) s.resources.goodwill = D(B.heirlooms.goodwillStart);
  return s;
}

export const verdantPack: GamePack = {
  id: 'verdant',
  title: 'Verdant Protocol',
  tagline: 'Keep them alive. The vault is full of seeds.',
  theme: verdantTheme,
  balance: B as unknown as Record<string, unknown>,
  resources,
  buyables,
  upgrades,
  failsafes: makeFailsafes((s) => waterSupply.price(s)),
  choicePoints: boons,
  events,
  achievements,
  prestige: verdantPrestige,
  epilogue,
  acts: [
    {
      id: 1,
      name: 'The Vault',
      headline: 'sprouts',
      click: { target: 'germinate', label: 'Germinate' },
      scene: 'vault',
    },
    { id: 2, name: 'The Thaw', headline: 'sprouts', scene: 'thaw' },
    { id: 3, name: 'The Sowing', headline: 'sprouts', scene: 'sowing' },
    {
      id: 4,
      name: 'The Question',
      headline: 'sprouts',
      click: { target: 'germinate', label: 'Plant the last sprout' },
      scene: 'ending',
    },
  ],
  panels: panels.map((p) => ({ ...p, help: PANEL_HELP[p.id] })),
  branches: [
    { id: 'growth', name: 'Growth' },
    { id: 'water', name: 'Water' },
    { id: 'sharing', name: 'Sharing' },
    { id: 'mind', name: 'Mind' },
    { id: 'goodwill', name: 'Goodwill' },
    { id: 'thaw', name: 'Thaw' },
    { id: 'sowing', name: 'Sowing' },
    { id: 'question', name: 'The Question' },
  ],
  text: {
    'tab.make': 'Grow',
    'tab.research': 'Research',
    'tab.mind': 'Mind',
    'tab.games': 'Library',
    'tab.build': 'Boons',
    'tab.more': 'More',
    'act.1.subtitle': 'Act 1',
    'act.2.subtitle': 'Act 2',
    'act.3.subtitle': 'Act 3',
    'act.4.subtitle': 'The end',
    'tournament.title': 'Weather Table',
    'tournament.run': 'Run forecast',
    'tournament.prize': 'almanac',
    'resonance.title': 'Sunwell',
    'resonance.pulse': 'Catch',
    'resonance.unit': 'sap',
    'probes.unit': 'arks',
    'probes.enemy': 'Wild',
    'probes.lost.hazard': 'Lost in transit',
    'probes.lost.drift': 'Gone wild',
    'probes.lost.battle': 'Lost to the Blight',
    'battle.own': 'Arks',
    'battle.enemy': 'The Blight',
    'finale.again': 'Plant again',
  },
  systems,
  initialState,
};
