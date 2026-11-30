import { D } from '../../engine/decimal';
import { battles } from '../../engine/modules/battles';
import { chain } from '../../engine/modules/chain';
import { power } from '../../engine/modules/power';
import { probes, type ProbeStatDef } from '../../engine/modules/probes';
import { swarm } from '../../engine/modules/swarm';
import { count, owns } from '../../engine/state';
import type { GameState } from '../../engine/types';
import {
  arkTrustCost,
  B,
  boon,
  frontStrength,
  groveMult,
  lightDemand,
  lightSupply,
  machineMult,
  machines,
  pauseMult,
  seasonGrowth,
  sporeSpeed,
  transitLoss,
  wellCapacity,
  wildingRate,
} from './balance';

const T = B.thaw;
const S = B.sowing;

/** §6.2 Light: the same rules as IdleClips power, with winter dimming the mirrors. */
export const light = power({
  supply: lightSupply,
  demand: lightDemand,
  capacity: (s) => count(s, 'well') * wellCapacity(s),
  charge: 'warmth',
  flywheel: (s) => owns(s, 'v_long_summer'),
  flywheelRate: T.flywheelRate,
  enabled: (s) => s.act === 2,
  fullStat: 'light.full',
  brownoutFlag: 'light.dim',
  brownoutBelow: 0.1,
});

export function myceliumAwake(s: GameState): boolean {
  if (s.flags['gone.mycelium']) return false;
  if (s.act === 2) return owns(s, 'v_mycelium');
  return s.act >= 3 && owns(s, 'v_mycelium') && owns(s, 'v_wake_mycelium');
}

/** §6.3 The Mycelium: grow or listen. Rests in winter. */
export const mycelium = swarm({
  id: 'mycelium',
  sliderId: 'mycelium',
  sliderMax: B.mycelium.sliderMax,
  sliderDefault: B.mycelium.sliderDefault,
  members: machines,
  gift: 'spores',
  giftStat: 'spores.received',
  giftThreshold: B.mycelium.sporeThreshold,
  speed: sporeSpeed,
  sizeBonus: (s) => (boon(s, 'b_delta_size') ? B.boons.sporeSize : 0),
  unlocked: myceliumAwake,
  tangled: {
    groups: (s) => [count(s, 'engine'), count(s, 'crawler')],
    ratio: B.mycelium.tangleRatio,
    fillPerSecond: B.mycelium.tangleFillPerSecond,
    buyId: 'tend',
    currency: 'almanac',
    cost: B.mycelium.tendCost,
    flag: 'mycelium.withdrew',
  },
  lines: {
    gift: (size) => `The Mycelium offers spores: +${size}`,
    stopped: 'The Mycelium has withdrawn',
    resumed: 'The Mycelium is listening again',
  },
});

const machineRate = (s: GameState, base: number, boost: number) =>
  machineMult(s)
    .mul(base * boost)
    .mul(mycelium.workMultiplier(s));

/** §6.1 Ice to meltwater to soil to biomass. Every rate takes the season's growth. */
export const thawChain = chain({
  enabled: (s) => s.act === 2 || s.act === 3,
  multiplier: (s) => light.performance(s) * seasonGrowth(s) * pauseMult(s),
  stages: [
    {
      id: 'thaw',
      from: 'ice',
      to: ['meltwater'],
      stat: 'ice.melted',
      count: (s) => count(s, 'engine'),
      rate: (s) => machineRate(s, T.engineRate, boon(s, 'b_wet_engines') ? B.boons.engines : 1),
    },
    {
      id: 'soil',
      from: 'meltwater',
      to: ['soil'],
      count: (s) => count(s, 'crawler'),
      rate: (s) =>
        machineRate(s, T.crawlerRate, boon(s, 'b_boreal_crawlers') ? B.boons.crawlers : 1),
    },
    {
      id: 'grow',
      from: 'soil',
      to: ['biomass', 'sprouts'],
      count: (s) => (s.flags['gone.groves'] ? 0 : count(s, 'grove')),
      rate: (s) => groveMult(s).mul(T.groveRate),
    },
  ],
});

const arkStats: ProbeStatDef[] = [
  {
    id: 'sail',
    name: 'Sail',
    effect: 'Multiplies Chart',
    bonus: (s) => (boon(s, 'b_mount_sail') ? B.boons.startStats : 0),
  },
  { id: 'chart', name: 'Chart', effect: 'Reaches barren worlds' },
  { id: 'budding', name: 'Budding', effect: 'Grows new arks' },
  {
    id: 'hull',
    name: 'Hull',
    effect: 'Fewer lost in transit',
    bonus: (s) => (boon(s, 'b_mount_hull') ? B.boons.startStats : 0),
  },
  { id: 'gardeners', name: 'Gardeners', effect: 'Grows machines and groves' },
  {
    id: 'resolve',
    name: 'Resolve',
    effect: 'Strength against the Blight',
    locked: (s) => !owns(s, 'v_resolve'),
    bonus: (s) => (boon(s, 'b_old_resolve') ? B.boons.startStats : 0),
  },
];

/** §7.1 Arks and §7.2 wilding. The Blight grows on its own as arks spread. */
export const arks = probes({
  id: 'arks',
  population: 'arks',
  drifted: 'wild',
  enemy: 'blight',
  stats: arkStats,
  launch: { buyId: 'ark', currency: 'biomass', cost: () => S.launchCost },
  trust: {
    buyId: 'atrust',
    currency: 'almanac',
    cost: arkTrustCost,
    startCap: S.trustCap,
    capBonus: (s) => (owns(s, 'v_name_gardens') ? S.namesCapBonus : 0),
  },
  cap: { buyId: 'acap', currency: 'vigor', cost: S.capVigor, step: S.capStep },
  explore: {
    rate: (s, lv) => D(S.chartRate).mul(lv.sail * lv.chart * pauseMult(s)),
    into: 'ice',
    total: S.reach,
    stat: 'explored',
  },
  replicate: (_s, lv) => S.budding * lv.budding,
  hazard: (s, lv) => transitLoss(s, lv.hull),
  drift: wildingRate,
  builders: [
    {
      countKey: 'grove',
      rate: (_s, lv) => S.groveBuild * lv.gardeners,
      cost: S.groveBuildCost,
      currency: 'biomass',
    },
    {
      countKey: 'engine',
      rate: (_s, lv) => S.machineBuild * lv.gardeners,
      cost: S.machineBuildCost,
      currency: 'biomass',
    },
    {
      countKey: 'crawler',
      rate: (_s, lv) => S.machineBuild * lv.gardeners,
      cost: S.machineBuildCost,
      currency: 'biomass',
    },
  ],
  enemyGrowth: (_s, alive) => alive.mul(S.blightGrowth),
  lostStats: { hazard: 'lost.transit', drift: 'lost.wild', battle: 'lost.blight' },
  unlocked: (s) => s.act === 3 && !s.flags['gone.arks'],
});

const ORDINALS = [
  'First',
  'Second',
  'Third',
  'Fourth',
  'Fifth',
  'Sixth',
  'Seventh',
  'Eighth',
  'Ninth',
  'Tenth',
];
const GARDENS = [
  'Hollow Moon',
  'the Quiet Shelf',
  'Lantern Reach',
  'Fernfall',
  'the Long Meadow',
  'Seedhome',
  'the Amber Field',
  'Rainward',
  'the Birch Sea',
  'Old Clover',
  'Mossgate',
  'the Ninth Valley',
];

/** §7.3 Blight fronts: the IdleClips battle resolver, with Resolve as strength. */
export const fronts = battles({
  own: 'arks',
  enemy: 'blight',
  minEnemy: S.front.minBlight,
  chance: S.front.chance,
  rounds: S.front.rounds,
  roundSeconds: S.front.roundSeconds,
  lossCoef: S.front.lossCoef,
  enemyStrength: S.front.blightStrength,
  rMin: S.front.rMin,
  rMax: S.front.rMax,
  strength: (s) => {
    const lv = arks.levels(s);
    return frontStrength(s, lv.resolve, lv.sail);
  },
  renown: 'vigor',
  shipsPer: S.front.shipsPer,
  maxShips: S.front.maxShips,
  streakBonus: (s) => (owns(s, 'v_perennial') ? S.front.streakVigor : 0),
  lostStat: 'lost.blight',
  name: (s, index, rng) => {
    if (!owns(s, 'v_name_gardens')) return null;
    return `${ORDINALS[(index - 1) % ORDINALS.length]} Front of ${GARDENS[rng.int(0, GARDENS.length - 1)]}`;
  },
  unlocked: (s) => s.act === 3 && !s.flags['gone.arks'],
  lines: {
    won: (name, vigor) => `${name ?? 'Front'} held. +${vigor} vigor`,
    lost: (name, vigor) => `${name ?? 'Front'} lost. -${vigor} vigor`,
  },
});
