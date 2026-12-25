import { D, Decimal } from '../../engine/decimal';
import { count, owns, res, timesBought } from '../../engine/state';
import type { GameState } from '../../engine/types';

/**
 * Every tunable number in IdleClips, from docs/idleclips/GAME_DESIGN.md. Systems and content read
 * from here; nothing else in the pack holds a magic number.
 */
export const B = {
  start: { wire: 1000, price: 0.25, trust: 2, cores: 1, memory: 1 },

  // §3.1 Making and selling
  click: { amount: 1, wirePerClip: 1 },
  price: { step: 0.01, min: 0.01, max: 100 },
  demand: { base: 0.8, adGrowth: 1.1, shownScale: 10 },
  sales: { coef: 0.07, exponent: 2.15, jitter: 0.1 },

  // §3.2 Wire
  wire: {
    spool: 1000,
    basePrice: 20,
    baseFloor: 15,
    perSpool: 0.05,
    decayPerSecond: 0.001,
    quietSeconds: 2.5,
    wobbleAmplitude: 6,
    wobblePeriod: 7,
  },

  // §3.3 Machines and ads
  autobender: { costOffset: 3, costBase: 1, costRatio: 1.1, rate: 1 },
  megapress: { costBase: 500, costRatio: 1.07, rate: 500 },
  ads: { costBase: 100, costRatio: 2 },

  // §3.4 Unlock order
  unlock: { statRowAtClips: 5, bendersAtCash: 3, wirePanelBelow: 800, computeAtClips: 1200 },

  // §4.1 Trust
  trust: { fibA: 3, fibB: 5, scale: 300, earlyFirstThreshold: 750 },

  // §4.2 Cycles
  cycles: { perMemory: 1000, regenPerCore: 24, overflowGrace: 8, overflowDecay: 0.05 },

  // §4.3 Insight: (log10(cores) * cores ^ power + cores - 1) / divisor
  insight: { power: 1.1, divisor: 1.8 },

  // §4.4 Market Desk
  market: {
    risks: [
      { id: 'low', label: 'Low', divisor: 7 },
      { id: 'medium', label: 'Medium', divisor: 5 },
      { id: 'high', label: 'High', divisor: 1 },
    ],
    defaultRisk: 0,
    maxPositions: 5,
    openChance: 0.25,
    moveInterval: 2.5,
    moveChance: 0.6,
    edge: 0.5,
    edgePerLevel: 0.01,
    sellAfterMoves: 5,
    sellChance: 0.3,
    priceMin: 10,
    priceMax: 300,
    upgradePower: 2.718,
    upgradeScale: 100,
    buyoutRevealTotal: 10_000,
  },

  // §4.5 Sim Arena
  arena: {
    entryBase: 1000,
    entryPerStrategy: 1000,
    entrySecondGuess: 16_000,
    rounds: 10,
    payoffMin: 1,
    payoffMax: 10,
    runSeconds: 4,
    autoDelay: 2,
    secondGuessMult: 2,
    placementBonus: [50_000, 30_000, 20_000] as [number, number, number],
    autoTrust: 90,
  },

  // §4.6 Resonance
  resonance: {
    unlockCores: 5,
    gain: 360,
    cooldown: 0.3,
    maxEmitters: 10,
    /** Period in seconds of each emitter's sine wave. */
    periods: [5, 7, 3.7, 9.1, 4.3, 6.1, 8.3, 2.9, 11.3, 5.9],
  },

  // §5 Directives
  directives: {
    tiers: [5, 10, 20, 35, 60],
    steadyClicks: 5,
    bulkSpoolMult: 0.75,
    earlyCycles: 2000,
    overclockRegen: 1.25,
    deepStackMemory: 1250,
    daydreamInsight: 1.3,
    storefrontDemand: 1.5,
    tolerancesBenders: 2,
    insiderEdge: 0.03,
    showmanForesight: 1.5,
    tunedGain: 1.5,
    tunedLoss: 0.5,
    polymathCycleCost: 0.9,
    colonyGiftSpeed: 1.25,
    ironLawSchism: 0.7,
    warlikeArms: 2,
  },

  // §6 Act 2: The Planet
  planet: {
    /** Fewest spare clips Act 2 starts with: enough for the first foundry, drones and lattice. */
    startSpare: 2e8,
    matter: 6e27,
    regions: 12,
    harvesterRate: 5.2e9,
    spinnerRate: 3.2e9,
    foundryRate: 2e11,
    droneCostCoef: 1e6,
    droneCostPower: 2.25,
    foundryCostBase: 1e8,
    /** Each purchase multiplies the next price; `upTo` is the count owned the factor applies to. */
    foundrySteps: [
      { upTo: 12, factor: 2 },
      { upTo: 19, factor: 1.5 },
      { upTo: 38, factor: 1.25 },
      { upTo: 78, factor: 1.15 },
      { upTo: Infinity, factor: 1.1 },
    ],
    /** For 1 to 7 owned the factor is this minus the count. */
    foundryEarlyBase: 11,
    foundryEarlyCount: 7,
    latticeCostCoef: 1e8,
    latticeCostPower: 2.78,
    latticeFirst: 1e7,
    cellCostCoef: 1e7,
    cellCostPower: 2.54,
    cellFirst: 1e6,
    latticeSupply: 0.5,
    droneDemand: 0.01,
    foundryDemand: 2,
    cellCapacity: 10_000,
    flywheelRate: 0.05,
    brownoutBelow: 0.1,
    fullPowerSeconds: 300,
    closedLoopBase: 1000,
    rivalryBase: 2,
    /** Counts above this no longer raise the exponent (keeps Decimals finite). */
    exponentCap: 1e12,
  },

  // §6.3 The Hive
  hive: {
    unlockDrones: 200,
    sliderMax: 200,
    sliderDefault: 100,
    giftThreshold: 50_000,
    restlessSeconds: 300,
    amuseBase: 10_000,
    amuseStep: 10_000,
    tangleRatio: 1.5,
    tangleFillPerSecond: 0.01,
    alignCost: 5000,
  },

  // §7 Act 3: The Dark
  dark: {
    universe: 3e55,
    launchCost: 1e17,
    trustCap: 20,
    trustCostPower: 1.47,
    trustCostScale: 500,
    capRenown: 91_118,
    capStep: 10,
    exploreRate: 5e20,
    replication: 0.008,
    hazardCoef: 3,
    hazardPower: 1.6,
    hullPlatingMult: 0.5,
    foundryBuild: 0.0001,
    foundryBuildCost: 1e8,
    droneBuild: 0.0002,
    droneBuildCost: 2e6,
    schism: 0.0001,
    schismPower: 1.2,
    namesCapBonus: 5,
    /** The Unbent never number more than this share of your seeders (or the battle minimum). */
    unbentRatio: 0.5,
    picket: { cost: 1e18, fraction: 0.75 },
    /** Regroup is offered under `below` seeders once `lost` have been lost; it returns `fleet`. */
    regroup: { below: 1000, lost: 1000, fleet: 1e6 },
    armsBonus: 2,
    wakeHiveDrones: 2,
    coreDumpMemory: 10,
    coreDumpClips: 1e22,
    zoomSteps: [1e-6, 1e-4, 0.01, 0.1, 0.5],
    battle: {
      minUnbent: 200_000,
      chance: 0.15,
      rounds: 12,
      roundSeconds: 0.5,
      lossCoef: 0.08,
      unbentStrength: 1.75,
      rMin: 0.5,
      rMax: 1.5,
      evasionPerSpeed: 0.1,
      shipsPer: 1e6,
      maxShips: 200,
      streakRenown: 10,
    },
    memorialRenown: 50_000,
    elegyRenown: 10_000,
  },

  // §8 The ending
  ending: { chainCycles: 1, goCost: 300_000, unwindCycles: 100_000, lastWire: 10, echoesPerRun: 1 },

  // §8 Echoes
  echoes: {
    demandPerLevel: 0.1,
    insightPerLevel: 0.1,
    headBenders: 3,
    headCash: 50,
    trustStart: 4,
    sightLookahead: 2,
  },

  // §9 Upgrade effects
  benderMult: {
    u_servo_tuning: 1.25,
    u_twin_mandrel: 1.5,
    u_zero_backlash: 1.75,
    u_fold_geometry: 6,
  } as Record<string, number>,
  pressMult: { u_press_cooling: 1.25, u_press_gang: 1.5, u_press_harmonics: 2 } as Record<
    string,
    number
  >,
  spoolMult: {
    u_fine_draw: 1.5,
    u_cold_draw: 1.75,
    u_lattice_draw: 2,
    u_foam_core: 3,
    u_vacuum_draw: 10,
  } as Record<string, number>,
  adEffect: { u_tagline: 1.5, u_earworm: 2, u_lullaby: 5 } as Record<string, number>,
  demandMult: { u_buyout: 5, u_monopoly: 10 } as Record<string, number>,
  trustGain: {
    u_buyout: 1,
    u_monopoly: 1,
    u_doggerel: 1,
    u_word_models: 1,
    u_rhythm_models: 1,
    u_packing_proofs: 1,
    u_knot_tables: 1,
    u_bluff_theory: 1,
    u_common_good: 1,
    u_cure: 10,
    u_accord: 12,
    u_cooling: 15,
    u_small_mercy: 20,
    u_gift: 1,
  } as Record<string, number>,
  foundryMult: { u_foundry_2: 100, u_foundry_3: 1000 } as Record<string, number>,
  droneMult: { u_flock_1: 100, u_flock_2: 1000 } as Record<string, number>,
  deskEdgeGain: { u_cure: 0.01, u_accord: 0.01, u_cooling: 0.01, u_small_mercy: 0.01 } as Record<
    string,
    number
  >,

  // §9 Upgrade costs. `cy` cycles, `in` insight, `fs` foresight. `*Each` is added per repeat.
  upgradeCosts: {
    u_servo_tuning: { cy: 750 },
    u_twin_mandrel: { cy: 2500 },
    u_zero_backlash: { cy: 5000 },
    u_fold_geometry: { cy: 6000 },
    u_mega_press: { cy: 16_000 },
    u_press_cooling: { cy: 14_000 },
    u_press_gang: { cy: 17_000 },
    u_press_harmonics: { cy: 19_500 },
    u_fine_draw: { cy: 1750 },
    u_cold_draw: { cy: 3500 },
    u_lattice_draw: { cy: 7500 },
    u_foam_core: { cy: 12_000 },
    u_vacuum_draw: { cy: 15_000 },
    u_auto_buyer: { cy: 7000 },
    u_ledger: { cy: 500 },
    u_tagline: { in: 25, cy: 2500 },
    u_earworm: { in: 45, cy: 4500 },
    u_buyout: { cash: 1_000_000 },
    u_monopoly: { cash: 10_000_000, fs: 3000 },
    u_insight: { cy: 1000 },
    u_resonator: { cy: 10_000 },
    u_resonator_coil: { cy: 10_000, cyEach: 5000 },
    u_market_desk: { cy: 10_000 },
    u_sim_arena: { cy: 12_000 },
    u_arena_roster: { cy: 15_000, cyEach: 2500 },
    u_auto_arena: { in: 50_000 },
    u_second_guess: { in: 12_000 },
    u_doggerel: { in: 10 },
    u_word_models: { in: 50 },
    u_rhythm_models: { in: 100 },
    u_packing_proofs: { in: 150 },
    u_knot_tables: { in: 200 },
    u_bluff_theory: { in: 250 },
    u_common_good: { in: 500, fs: 3000, cy: 20_000 },
    u_cure: { cy: 25_000 },
    u_accord: { cy: 30_000, fs: 15_000 },
    u_cooling: { cy: 50_000, fs: 4500 },
    u_small_mercy: { cy: 20_000 },
    u_gift: { cash: 40_000, cashDoubles: true },
    u_lullaby: { cy: 7500, trust: 1 },
    u_chorus_drones: { cy: 70_000 },
    u_release: { trust: 100 },
    u_clip_forging: { cy: 45_000 },
    u_sun_lattice: { cy: 40_000 },
    u_matter_wire: { cy: 35_000 },
    u_harvesters: { cy: 25_000 },
    u_spinners: { cy: 25_000 },
    u_foundries: { cy: 35_000 },
    u_foundry_2: { cy: 80_000 },
    u_foundry_3: { cy: 85_000 },
    u_closed_loop: { clips: 1e21 },
    u_flock_1: { cy: 60_000 },
    u_flock_2: { cy: 100_000 },
    u_flock_3: { fs: 20_000 },
    u_hive: { fs: 36_000 },
    u_flywheel: { in: 20_000 },
    u_departure: { cy: 100_000, charge: 5e6, clips: 5e27 },
    u_wake_hive: { cy: 100_000 },
    u_hull_plating: { cy: 100_000 },
    u_arms: { cy: 120_000 },
    u_evasion: { cy: 140_000, fs: 20_000 },
    u_battle_names: { in: 50_000 },
    u_streaks: { cy: 160_000, fs: 15_000 },
    u_memorial: { cy: 200_000, in: 60_000, clips: 5e31 },
    u_elegy: { in: 20_000, fs: 8000, inEach: 3000 },
    u_attachment: { in: 50_000 },
  } as Record<string, UpgradeCostSpec>,

  // §9 Upgrade thresholds
  reveal: {
    megaPressBenders: 75,
    autoBuyerSpools: 15,
    coldDrawSpool: 1500,
    latticeDrawSpool: 2600,
    foamCoreSpool: 5000,
    vacuumDrawSpool: 15_000,
    resonatorCores: 5,
    marketDeskTrust: 8,
    giftTrustMin: 85,
    giftTrustMax: 99,
    hotLineFoundries: 8,
    whiteLineFoundries: 16,
    closedLoopFoundries: 40,
    flock1Drones: 500,
    flock2Drones: 3000,
    flock3Drones: 20_000,
    flywheelLattices: 30,
    hullPlatingLost: 100,
    armsLost: 1,
    evasionLost: 1e7,
    insightSteps: {
      u_word_models: 50,
      u_rhythm_models: 100,
      u_packing_proofs: 150,
      u_knot_tables: 200,
      u_bluff_theory: 250,
    } as Record<string, number>,
  },
  repeats: { u_resonator_coil: 9, u_arena_roster: 7 },
  releaseTrust: 100,

  // §15 Flavour lines in the log
  flavor: { firstAfter: 40, every: [70, 130] as [number, number] },

  /** When the advice bar speaks up. */
  advice: { glutStock: 500, glutSeconds: 90, unbentShare: 0.25, startDesign: 8 },

  /** Clip rush: clips of different values that must be caught quickly. */
  frenzy: {
    firstAfter: 180,
    gap: [150, 240] as [number, number],
    offerSeconds: 20,
    duration: 12,
    spawnEvery: 0.45,
    lifetime: 1.8,
    values: [
      { value: 1, weight: 60 },
      { value: 5, weight: 27 },
      { value: 25, weight: 11 },
      { value: 100, weight: 2 },
    ],
    unitSeconds: 0.5,
    minimumUnit: 2,
  },

  // §14 Timed opportunities
  opportunities: {
    firstAfter: 60,
    gap: [40, 75] as [number, number],
    rush: { factor: 1.6, minimum: 30, duration: 60, payMult: 2 },
    handBatch: { clicks: 40, duration: 30, spools: 2 },
  },

  // §9.9 Failsafes
  failsafes: {
    advanceTrust: 1,
    rebalanceInsight: 100_000,
    rewindCycles: -10_000,
  },

  // §10 Story events
  events: {
    firstDayClips: 100,
    firstDayCash: 20,
    nightShiftBenders: 12,
    nightShiftBenderMult: 1.1,
    nightShiftFund: 200,
    nightShiftTrust: 1,
    auditorTrust: 15,
    auditorMemory: 1,
    auditorCycles: 2000,
    rivalForesight: 3000,
    rivalDemand: 1.2,
    lastQuestionTrust: 95,
    lastQuestionInsight: 5000,
    quietCitiesRegions: 3,
    quietCitiesDemand: 1.05,
    quietCitiesGifts: 1.1,
    quietCitiesSupply: 1.1,
    firstSchismUnbent: 1000,
    firstSchismUp: 1.05,
    firstSchismInsight: 1.25,
    firstSchismDown: 0.95,
    halfShare: 0.5,
    halfPauseSeconds: 60,
    halfBoost: 1.25,
  },

  // §11 Achievements
  achievements: {
    thousand: 1000,
    million: 1e6,
    trillion: 1e12,
    handsOffBenders: 10,
    luxuryPrice: 1,
    fullHeadCycles: 10_000,
    traderWithdrawn: 1_000_000,
    championStreak: 5,
    phaseCycles: 3000,
    trusted: 100,
    octillion: 1e27,
    hiveGifts: 100,
    streak: 10,
    schismUnbent: 1e9,
  },
} as const;

export interface UpgradeCostSpec {
  cy?: number;
  in?: number;
  fs?: number;
  cash?: number;
  trust?: number;
  cyEach?: number;
  inEach?: number;
  cashDoubles?: boolean;
  /** Spare clips. */
  clips?: number;
  /** Stored power, in MW-seconds. */
  charge?: number;
}

/* ------------------------------------------------------------ build perks */

/** True when a Directive option was picked at any tier. */
export function chose(s: GameState, optionId: string): boolean {
  for (const key in s.choices) if (s.choices[key] === optionId) return true;
  return false;
}

/** Level of an Echo perk, copied into the run when it starts. */
export function echo(s: GameState, perkId: string): number {
  return count(s, `echo.${perkId}`);
}

function product(s: GameState, table: Record<string, number>): number {
  let m = 1;
  for (const id in table) if (owns(s, id)) m *= table[id];
  return m;
}

/* ---------------------------------------------------------------- §3 Shop */

export function clickAmount(s: GameState): number {
  return chose(s, 'd_steady') ? B.directives.steadyClicks : B.click.amount;
}

/** `1.1 ^ (adLevel - 1) * adEffect`. `counts.ads` holds campaigns bought, so adLevel = ads + 1. */
export function adLevel(s: GameState): number {
  return count(s, 'ads') + 1;
}

export function adEffect(s: GameState): number {
  return product(s, B.adEffect);
}

export function adMultiplier(s: GameState): number {
  return B.demand.adGrowth ** (adLevel(s) - 1) * adEffect(s);
}

export function demandMult(s: GameState): number {
  let m = product(s, B.demandMult);
  if (chose(s, 'd_storefront')) m *= B.directives.storefrontDemand;
  if (s.eventsSeen.e_rival === 'b') m *= B.events.rivalDemand;
  m *= 1 + B.echoes.demandPerLevel * echo(s, 'echoDemand');
  return m;
}

/** `(0.8 / price) * adMultiplier * demandMult`. */
export function demand(s: GameState, price: number): number {
  return (B.demand.base / Math.max(B.price.min, price)) * adMultiplier(s) * demandMult(s);
}

/** Clips sold per second before stock limits and jitter: `0.07 * demand ^ 2.15`. */
export function salesPerSecond(demandValue: number): number {
  return B.sales.coef * demandValue ** B.sales.exponent;
}

export function benderMult(s: GameState): number {
  let m = product(s, B.benderMult);
  if (chose(s, 'd_tolerances')) m *= B.directives.tolerancesBenders;
  if (s.eventsSeen.e_night_shift === 'a') m *= B.events.nightShiftBenderMult;
  return m;
}

export function pressMult(s: GameState): number {
  return product(s, B.pressMult);
}

export function spoolSize(s: GameState): number {
  return B.wire.spool * product(s, B.spoolMult);
}

export function spoolPriceMult(s: GameState): number {
  return chose(s, 'd_bulk') ? B.directives.bulkSpoolMult : 1;
}

/* ------------------------------------------------------------- §4 Compute */

export function firstTrustThreshold(s: GameState): number {
  return s.eventsSeen.e_first_day === 'b'
    ? B.trust.earlyFirstThreshold
    : B.trust.fibA * B.trust.scale;
}

export function capacityPerMemory(s: GameState): number {
  return chose(s, 'd_deep') ? B.directives.deepStackMemory : B.cycles.perMemory;
}

export function regenPerCore(s: GameState): number {
  return B.cycles.regenPerCore * (chose(s, 'd_overclock') ? B.directives.overclockRegen : 1);
}

/** `(log10(cores) * cores ^ 1.1 + cores - 1) / 4 * (1 + 0.1 * echoInsight)`, then run perks. */
export function insightRate(s: GameState): number {
  const cores = Math.max(1, count(s, 'cores'));
  const base = (Math.log10(cores) * cores ** B.insight.power + cores - 1) / B.insight.divisor;
  let m = 1 + B.echoes.insightPerLevel * echo(s, 'echoInsight');
  if (chose(s, 'd_daydream')) m *= B.directives.daydreamInsight;
  if (s.eventsSeen.e_first_schism === 'a') m *= B.events.firstSchismInsight;
  return base * m;
}

export function unspentTrust(s: GameState): number {
  return (
    Math.floor(res(s, 'trust').toNumber()) -
    count(s, 'cores') -
    count(s, 'memory') +
    count(s, 'alloc.bonus')
  );
}

export function cycleCostMult(s: GameState): number {
  return chose(s, 'd_polymath') ? B.directives.polymathCycleCost : 1;
}

/* ------------------------------------------------------------ §4.4 Market */

export function deskEdge(s: GameState): number {
  let edge: number = B.market.edge;
  for (const id in B.deskEdgeGain) if (owns(s, id)) edge += B.deskEdgeGain[id];
  if (chose(s, 'd_insider')) edge += B.directives.insiderEdge;
  return edge;
}

export function deskUpgradeCost(level: number): number {
  return Math.floor((level + 1) ** B.market.upgradePower * B.market.upgradeScale);
}

/* ------------------------------------------------------------- §4.5 Arena */

export function arenaRoster(s: GameState): number {
  return 1 + timesBought(s, 'u_arena_roster');
}

export function arenaEntry(s: GameState): Decimal {
  const base = owns(s, 'u_second_guess')
    ? B.arena.entrySecondGuess
    : B.arena.entryBase + B.arena.entryPerStrategy * timesBought(s, 'u_arena_roster');
  return D(base * cycleCostMult(s));
}

export function foresightMult(s: GameState): number {
  let m = owns(s, 'u_second_guess') ? B.arena.secondGuessMult : 1;
  if (chose(s, 'd_showman')) m *= B.directives.showmanForesight;
  return m;
}

/* --------------------------------------------------------- §4.6 Resonance */

export function emitterCount(s: GameState): number {
  return owns(s, 'u_resonator') ? 1 + timesBought(s, 'u_resonator_coil') : 0;
}

/* ---------------------------------------------------------- §6 The Planet */

export function drones(s: GameState): number {
  return count(s, 'harvester') + count(s, 'spinner');
}

/** Price of the next foundry: 1e8, multiplied after each purchase by that count's step factor. */
export function foundryCost(owned: number): Decimal {
  const P = B.planet;
  let mult = D(1);
  const early = Math.min(Math.floor(owned), P.foundryEarlyCount);
  for (let k = 1; k <= early; k++) mult = mult.mul(P.foundryEarlyBase - k);
  let from: number = P.foundryEarlyCount;
  for (const step of P.foundrySteps) {
    if (owned <= from) break;
    const n = Math.min(owned, step.upTo) - from;
    mult = mult.mul(Decimal.pow(step.factor, n));
    from = step.upTo;
  }
  return mult.mul(P.foundryCostBase);
}

/** x100 and x1,000 upgrades, then x1,000 per foundry with Closed Loop (computed, never stored). */
export function foundryMult(s: GameState): Decimal {
  let m = D(product(s, B.foundryMult));
  if (owns(s, 'u_closed_loop')) {
    m = m.mul(
      Decimal.pow(B.planet.closedLoopBase, Math.min(count(s, 'foundry'), B.planet.exponentCap)),
    );
  }
  return m;
}

/** x100 and x1,000 upgrades, then doubled per drone with Flocking: Rivalry. */
export function droneMult(s: GameState): Decimal {
  let m = D(product(s, B.droneMult));
  if (owns(s, 'u_flock_3')) {
    m = m.mul(Decimal.pow(B.planet.rivalryBase, Math.min(drones(s), B.planet.exponentCap)));
  }
  return m;
}

/** Supply `0.5 MW * lattices`. */
export function powerSupply(s: GameState): number {
  const m = s.eventsSeen.e_quiet_cities === 'b' ? B.events.quietCitiesSupply : 1;
  return B.planet.latticeSupply * count(s, 'lattice') * m;
}

/** Demand `0.01 MW * drones + 2 MW * foundries`. */
export function powerDemand(s: GameState): number {
  const m = s.eventsSeen.e_quiet_cities === 'a' ? B.events.quietCitiesDemand : 1;
  return (B.planet.droneDemand * drones(s) + B.planet.foundryDemand * count(s, 'foundry')) * m;
}

export function giftSpeed(s: GameState): number {
  let m = chose(s, 'd_colony') ? B.directives.colonyGiftSpeed : 1;
  if (s.eventsSeen.e_quiet_cities === 'a') m *= B.events.quietCitiesGifts;
  return m;
}

/** Share of Earth's matter already taken, 0..1. */
export function earthUsed(s: GameState): number {
  const used = s.stats['matter.used'];
  return used ? Math.min(1, used.div(B.planet.matter).toNumber()) : 0;
}

/** e_half option B: production stops for 60 s, then runs 25% faster for the rest of the run. */
export function halfMult(s: GameState): number {
  if (s.eventsSeen.e_half !== 'b') return 1;
  return s.time < count(s, 'half.until') ? 0 : B.events.halfBoost;
}

/* ------------------------------------------------------------ §7 The Dark */

/** `floor((trust + 1) ^ 1.47 * 500)` foresight. */
export function seederTrustCost(trust: number): number {
  return Math.floor((trust + 1) ** B.dark.trustCostPower * B.dark.trustCostScale);
}

/** Lost to hazards per seeder per second: `1 / (3 * shielding ^ 1.6 + 1)`, halved by plating. */
export function hazardRate(s: GameState, shielding: number): number {
  const base = 1 / (B.dark.hazardCoef * shielding ** B.dark.hazardPower + 1);
  return owns(s, 'u_hull_plating') ? base * B.dark.hullPlatingMult : base;
}

/** `0.0001 * seederTrust ^ 1.2` per seeder per second. */
export function schismRate(s: GameState, trust: number): number {
  let m = chose(s, 'd_iron') ? B.directives.ironLawSchism : 1;
  if (s.eventsSeen.e_first_schism === 'a') m *= B.events.firstSchismUp;
  if (s.eventsSeen.e_first_schism === 'b') m *= B.events.firstSchismDown;
  return B.dark.schism * trust ** B.dark.schismPower * m;
}

/** Arms, plus 10% per Speed with Evasive Patterns. */
export function battleStrength(s: GameState, arms: number, speed: number): number {
  return arms * (owns(s, 'u_evasion') ? 1 + B.dark.battle.evasionPerSpeed * speed : 1);
}

export function universeShare(s: GameState): number {
  const explored = s.stats.explored;
  return explored ? Math.min(1, explored.div(B.dark.universe).toNumber()) : 0;
}
