import { Decimal, D } from '../../engine/decimal';
import { battles } from '../../engine/modules/battles';
import { chain } from '../../engine/modules/chain';
import { power } from '../../engine/modules/power';
import { probes, type ProbeStatDef } from '../../engine/modules/probes';
import { swarm } from '../../engine/modules/swarm';
import { count, owns, res } from '../../engine/state';
import type { GameState } from '../../engine/types';
import {
  B,
  battleStrength,
  chose,
  droneMult,
  drones,
  foundryMult,
  giftSpeed,
  halfMult,
  hazardRate,
  powerDemand,
  powerSupply,
  schismRate,
  seederTrustCost,
} from './balance';

const P = B.planet;
const K = B.dark;

/** §6.2 Power. Only the planet needs a grid; in the Dark performance is always 100%. */
export const grid = power({
  supply: powerSupply,
  demand: powerDemand,
  capacity: (s) => count(s, 'cellbank') * P.cellCapacity,
  charge: 'charge',
  flywheel: (s) => owns(s, 'u_flywheel'),
  flywheelRate: P.flywheelRate,
  enabled: (s) => s.act === 2,
  fullStat: 'power.full',
  brownoutFlag: 'ach.brownout',
  brownoutBelow: P.brownoutBelow,
});

export function hiveAwake(s: GameState): boolean {
  if (s.flags['gone.hive']) return false;
  if (s.act === 2) return owns(s, 'u_hive');
  return s.act >= 3 && owns(s, 'u_hive') && owns(s, 'u_wake_hive');
}

/** §6.3 The Hive. */
export const hive = swarm({
  id: 'hive',
  sliderId: 'hive',
  sliderMax: B.hive.sliderMax,
  sliderDefault: B.hive.sliderDefault,
  members: drones,
  gift: 'gifts',
  giftStat: 'gifts.received',
  giftThreshold: B.hive.giftThreshold,
  speed: giftSpeed,
  unlocked: hiveAwake,
  restless: {
    when: (s) => s.act === 2 && res(s, 'matter').lte(0) && drones(s) > 0,
    seconds: B.hive.restlessSeconds,
    buyId: 'amuse',
    currency: 'insight',
    cost: (uses) => B.hive.amuseBase + B.hive.amuseStep * uses,
  },
  tangled: {
    groups: (s) => [count(s, 'harvester'), count(s, 'spinner')],
    ratio: B.hive.tangleRatio,
    fillPerSecond: B.hive.tangleFillPerSecond,
    buyId: 'align',
    currency: 'foresight',
    cost: B.hive.alignCost,
    flag: 'ach.tangled',
  },
  lines: {
    gift: (size) => `The Hive sends a gift: +${size}`,
    stopped: 'The Hive has stopped',
    resumed: 'The Hive is working again',
  },
});

const droneRate = (s: GameState, base: number) =>
  droneMult(s).mul(base).mul(hive.workMultiplier(s));

/** §6.1 Matter to ore to wire to clips. */
export const planetChain = chain({
  enabled: (s) => s.act === 2 || s.act === 3,
  multiplier: (s) => grid.performance(s) * halfMult(s),
  stages: [
    {
      id: 'harvest',
      from: 'matter',
      to: ['ore'],
      stat: 'matter.used',
      count: (s) => count(s, 'harvester'),
      rate: (s) => droneRate(s, P.harvesterRate),
    },
    {
      id: 'spin',
      from: 'ore',
      to: ['wire'],
      count: (s) => count(s, 'spinner'),
      rate: (s) => droneRate(s, P.spinnerRate),
      enabled: (s) => owns(s, 'u_matter_wire'),
    },
    {
      id: 'forge',
      from: 'wire',
      to: ['clips', 'spare'],
      count: (s) => (s.flags['gone.foundries'] ? 0 : count(s, 'foundry')),
      rate: (s) => foundryMult(s).mul(P.foundryRate),
    },
  ],
});

const seederStats: ProbeStatDef[] = [
  { id: 'speed', name: 'Speed', effect: 'Multiplies Survey' },
  { id: 'survey', name: 'Survey', effect: 'Finds matter' },
  { id: 'replication', name: 'Replication', effect: 'Builds more seeders' },
  { id: 'shielding', name: 'Shielding', effect: 'Fewer lost to hazards' },
  { id: 'foundry', name: 'Foundry', effect: 'Builds foundries' },
  { id: 'harvester', name: 'Harvester', effect: 'Builds harvester drones' },
  { id: 'spinner', name: 'Spinner', effect: 'Builds spinner drones' },
  {
    id: 'arms',
    name: 'Arms',
    effect: 'Strength in battle',
    bonus: (s) =>
      (chose(s, 'd_warlike') ? B.directives.warlikeArms : 0) +
      (owns(s, 'u_arms') ? K.armsBonus : 0),
  },
];

/** §7.1 Seeders and §7.2 schism. */
export const seeders = probes({
  id: 'probes',
  population: 'seeders',
  drifted: 'unbent',
  stats: seederStats,
  launch: { buyId: 'seeder', currency: 'spare', cost: () => K.launchCost },
  trust: {
    buyId: 'ptrust',
    currency: 'foresight',
    cost: seederTrustCost,
    startCap: K.trustCap,
    capBonus: (s) => (owns(s, 'u_battle_names') ? K.namesCapBonus : 0),
  },
  cap: { buyId: 'pcap', currency: 'renown', cost: K.capRenown, step: K.capStep },
  explore: {
    rate: (s, lv) => D(K.exploreRate).mul(lv.speed * lv.survey * halfMult(s)),
    into: 'matter',
    total: K.universe,
    stat: 'explored',
  },
  replicate: (_s, lv) => K.replication * lv.replication,
  hazard: (s, lv) => hazardRate(s, lv.shielding),
  drift: schismRate,
  builders: [
    {
      countKey: 'foundry',
      rate: (_s, lv) => K.foundryBuild * lv.foundry,
      cost: K.foundryBuildCost,
      currency: 'spare',
    },
    {
      countKey: 'harvester',
      rate: (_s, lv) => K.droneBuild * lv.harvester,
      cost: K.droneBuildCost,
      currency: 'spare',
    },
    {
      countKey: 'spinner',
      rate: (_s, lv) => K.droneBuild * lv.spinner,
      cost: K.droneBuildCost,
      currency: 'spare',
    },
  ],
  enemyLimit: (_s, alive) => Decimal.max(K.battle.minUnbent, alive.mul(K.unbentRatio)),
  purge: {
    buyId: 'picket',
    currency: 'spare',
    cost: () => K.picket.cost,
    fraction: K.picket.fraction,
  },
  lostStats: { hazard: 'lost.hazard', drift: 'lost.schism', battle: 'lost.battle' },
  unlocked: (s) => s.act === 3 && !s.flags['gone.seeders'],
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
const PLACES = [
  'the Kestrel Reach',
  'Halloran Deep',
  'the Long Shelf',
  'Brightline Gap',
  'the Quiet Fold',
  'Spool Drift',
  'the Ninth Lattice',
  'Tin Harbour',
  'the Bender Shoals',
  'Staple Rise',
  'the Cold Draw',
  'Mandrel Sound',
];

/** §7.3 Battles against the Unbent. */
export const fleet = battles({
  own: 'seeders',
  enemy: 'unbent',
  minEnemy: K.battle.minUnbent,
  chance: K.battle.chance,
  rounds: K.battle.rounds,
  roundSeconds: K.battle.roundSeconds,
  lossCoef: K.battle.lossCoef,
  enemyStrength: K.battle.unbentStrength,
  rMin: K.battle.rMin,
  rMax: K.battle.rMax,
  strength: (s) => {
    const lv = seeders.levels(s);
    return battleStrength(s, lv.arms, lv.speed);
  },
  renown: 'renown',
  shipsPer: K.battle.shipsPer,
  maxShips: K.battle.maxShips,
  streakBonus: (s) => (owns(s, 'u_streaks') ? K.battle.streakRenown : 0),
  lostStat: 'lost.battle',
  name: (s, index, rng) => {
    if (!owns(s, 'u_battle_names')) return null;
    const place = PLACES[rng.int(0, PLACES.length - 1)];
    const ordinal = ORDINALS[(index - 1) % ORDINALS.length];
    return `${ordinal} Battle of ${place}`;
  },
  unlocked: (s) => s.act === 3 && !s.flags['gone.seeders'],
  lines: {
    won: (name, renown) => `${name ?? 'Battle'} won. +${renown} renown`,
    lost: (name, renown) => `${name ?? 'Battle'} lost. -${renown} renown`,
  },
});
