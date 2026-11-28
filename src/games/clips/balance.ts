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
  autobender: { costOffset: 5, costBase: 1, costRatio: 1.1, rate: 1 },
  megapress: { costBase: 500, costRatio: 1.07, rate: 500 },
  ads: { costBase: 100, costRatio: 2 },

  // §3.4 Unlock order
  unlock: { statRowAtClips: 5, bendersAtCash: 5, wirePanelBelow: 800, computeAtClips: 2000 },

  // §4.1 Trust
  trust: { fibA: 3, fibB: 5, scale: 1000, earlyFirstThreshold: 2500 },

  // §4.2 Cycles
  cycles: { perMemory: 1000, regenPerCore: 10, overflowGrace: 8, overflowDecay: 0.05 },

  // §4.3 Insight: (log10(cores) * cores ^ power + cores - 1) / divisor
  insight: { power: 1.1, divisor: 4 },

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
    u_mega_press: { cy: 12_000 },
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
    u_second_guess: { in: 25_000 },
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
    u_gift: { cash: 500_000, cashDoubles: true },
    u_lullaby: { cy: 7500, trust: 1 },
    u_chorus_drones: { cy: 70_000 },
    u_release: { trust: 100 },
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
    nightShiftBenders: 25,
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
  },
} as const;

export interface UpgradeCostSpec {
  cy?: number;
  in?: number;
  fs?: number;
  cash?: number;
  trust?: number;
  cyEach?: number;
  cashDoubles?: boolean;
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
