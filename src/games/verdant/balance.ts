import { D, Decimal } from '../../engine/decimal';
import { count, owns, res, timesBought } from '../../engine/state';
import type { GameState } from '../../engine/types';

/**
 * Every tunable number in Verdant Protocol, from docs/verdant/GAME_DESIGN.md. Systems and content
 * read from here; nothing else in the pack holds a magic number.
 */
export const B = {
  start: { water: 1000, dial: 50, goodwill: 2, roots: 1, rings: 1 },

  // §3.1 Growing
  click: { amount: 1, waterPerSprout: 1 },
  canopy: { divisor: 3 },

  // §3.2 Share or plant
  share: {
    needBase: 3.2,
    needCoef: 0.07,
    needPower: 2.15,
    suppliesPerShared: 0.25,
    beaconGrowth: 1.25,
  },

  // §3.3 Water
  water: {
    run: 1000,
    basePrice: 40,
    baseFloor: 32,
    perRun: 0.05,
    decayPerSecond: 0.001,
    quietSeconds: 2.5,
    wobbleAmplitude: 6,
    wobblePeriod: 7,
    summerCost: 1.25,
  },

  // §3.4 Racks and beacons
  rack: { costOffset: 3, costBase: 1, costRatio: 1.1, rate: 1 },
  tower: { costBase: 500, costRatio: 1.07, rate: 500 },
  beacon: { costBase: 100, costRatio: 2 },

  // §3.5 Seasons: a 6 minute year
  seasons: {
    names: ['Spring', 'Summer', 'Autumn', 'Winter'],
    length: 90,
    longSeason: 120,
    growth: [1.5, 1, 1, 0.5],
    trade: [1, 1, 1.5, 1],
    sap: [1, 1, 1, 1.5],
    /** Mirror Array output in winter. */
    winterLight: 0.7,
    /** Mycelium spore progress in winter. */
    winterSpores: 0.5,
  },

  // §3.6 Unlock order
  unlock: { statRowAtSprouts: 5, racksAtSupplies: 3, waterPanelBelow: 800, mindAtSprouts: 700 },

  // §4.1 Goodwill
  goodwill: { fibA: 3, fibB: 5, scale: 300, earlyFirstThreshold: 750 },

  // §4.2 Sap
  sap: { perRing: 1000, regenPerRoot: 24, overflowGrace: 8, overflowDecay: 0.05 },

  // §4.3 Dreams: (log10(roots) * roots ^ power + roots - 1) / divisor
  dreams: { power: 1.1, divisor: 1.6 },

  // §4.4 Species Library
  library: { base: 25, growth: 1.6, perSpecies: 0.08, perSpeciesRainforest: 0.1, shelfSize: 6 },

  // §4.5 Weather Table
  table: {
    entryBase: 1000,
    entryPerModel: 1000,
    entryHindsight: 16_000,
    rounds: 10,
    payoffMin: 1,
    payoffMax: 10,
    runSeconds: 4,
    autoDelay: 2,
    hindsightMult: 2,
    placementBonus: [50_000, 30_000, 20_000] as [number, number, number],
    autoGoodwill: 90,
  },

  // §4.6 Sunwell
  sunwell: {
    unlockRoots: 5,
    gain: 360,
    cooldown: 0.3,
    periods: [6, 4.4, 8.2, 3.3, 5.6, 7.4, 2.7, 9.6, 4.9, 6.8],
  },

  // §5 Biome boons
  boons: {
    groves: 1.5,
    crawlers: 1.5,
    engines: 1.5,
    dreams: 1.3,
    sapCapacity: 1.25,
    sporeSpeed: 1.25,
    sporeSize: 1,
    mirrorLight: 1.25,
    heatWells: 2,
    lightDemand: 0.8,
    dreamCost: 0.85,
    almanac: 1.5,
    sunGain: 1.5,
    sunLoss: 0.5,
    startStats: 2,
    wilding: 0.7,
  },

  // §6 Act 2: The Thaw
  thaw: {
    /** Least biomass Act 2 starts with: enough for the first Grove, machines and mirror. */
    startBiomass: 2e8,
    ice: 6e27,
    biomes: 12,
    engineRate: 5.2e9,
    crawlerRate: 3.2e9,
    groveRate: 2e11,
    machineCostCoef: 1e6,
    machineCostPower: 2.25,
    groveCostBase: 1e8,
    groveSteps: [
      { upTo: 12, factor: 2 },
      { upTo: 19, factor: 1.5 },
      { upTo: 38, factor: 1.25 },
      { upTo: 78, factor: 1.15 },
      { upTo: Infinity, factor: 1.1 },
    ],
    groveEarlyBase: 11,
    groveEarlyCount: 7,
    mirrorCostCoef: 1e8,
    mirrorCostPower: 2.78,
    mirrorFirst: 1e7,
    wellCostCoef: 1e7,
    wellCostPower: 2.54,
    wellFirst: 1e6,
    mirrorLight: 0.5,
    machineDemand: 0.01,
    groveDemand: 2,
    wellCapacity: 10_000,
    flywheelRate: 0.05,
    motherTreesBase: 1000,
    symbiosisBase: 2,
    exponentCap: 1e12,
  },

  // §6.3 The Mycelium
  mycelium: {
    unlockMachines: 200,
    sliderMax: 200,
    sliderDefault: 100,
    sporeThreshold: 50_000,
    tangleRatio: 1.5,
    tangleFillPerSecond: 0.01,
    tendCost: 5000,
  },

  // §7 Act 3: The Sowing
  sowing: {
    reach: 3e55,
    launchCost: 1e17,
    trustCap: 20,
    trustCostPower: 1.47,
    trustCostScale: 500,
    capVigor: 91_118,
    capStep: 10,
    chartRate: 5e20,
    budding: 0.0045,
    hullCoef: 3,
    hullPower: 1.6,
    barkHullsMult: 0.5,
    groveBuild: 0.0001,
    groveBuildCost: 1e8,
    machineBuild: 0.0002,
    machineBuildCost: 2e6,
    wilding: 0.0001,
    wildingPower: 1.2,
    blightGrowth: 0.0002,
    namesCapBonus: 5,
    wakeMachines: 2,
    cuttingRings: 10,
    cuttingBiomass: 1e22,
    zoomSteps: [1e-6, 1e-4, 0.01, 0.1, 0.5],
    front: {
      minBlight: 200_000,
      chance: 0.15,
      rounds: 12,
      roundSeconds: 0.5,
      lossCoef: 0.08,
      blightStrength: 1.75,
      rMin: 0.5,
      rMax: 1.5,
      windwardPerSail: 0.1,
      shipsPer: 1e6,
      maxShips: 200,
      streakVigor: 10,
    },
    firstTreeVigor: 50_000,
    plantingSongVigor: 10_000,
  },

  // §8 The ending
  ending: { chainSap: 1, tendCost: 300_000, letGoSap: 100_000, lastWater: 1, heirloomsPerRun: 1 },

  // §8 Heirlooms
  heirlooms: {
    needPerLevel: 0.1,
    dreamsPerLevel: 0.1,
    seedbank: 3,
    goodwillStart: 4,
    evergreenWinter: 0.75,
  },

  // §9 Upgrade effects
  rackMult: {
    v_rack_timers: 1.25,
    v_root_mist: 1.5,
    v_light_recipes: 1.75,
    v_companions: 6,
  } as Record<string, number>,
  towerMult: { v_tower_pumps: 1.25, v_stacked_trays: 1.5, v_night_bloom: 2 } as Record<
    string,
    number
  >,
  runMult: {
    v_filters: 1.5,
    v_deep_bore: 1.75,
    v_fog_nets: 2,
    v_aquifer_map: 3,
    v_closed_cycle: 10,
  } as Record<string, number>,
  beaconEffect: { v_kind_word: 1.5, v_lantern_songs: 2 } as Record<string, number>,
  needMult: { v_feast: 5, v_common_table: 10 } as Record<string, number>,
  goodwillGain: {
    v_feast: 1,
    v_common_table: 1,
    v_rain_rhyme: 1,
    v_seed_names: 1,
    v_work_songs: 1,
    v_leaf_pattern: 1,
    v_graft_lore: 1,
    v_reading_clouds: 1,
    v_valley_needs: 1,
    v_clean_wells: 10,
    v_long_truce: 12,
    v_winter_stores: 15,
    v_school: 20,
    v_festival: 1,
  } as Record<string, number>,
  groveMult: { v_old_growth: 100, v_deep_roots: 1000 } as Record<string, number>,
  machineMult: { v_herd_paths: 100, v_migration: 1000 } as Record<string, number>,

  // §9 Upgrade costs. `sap`, `dr` dreams, `al` almanac. `*Each` is added per repeat.
  upgradeCosts: {
    v_rack_timers: { sap: 750 },
    v_root_mist: { sap: 2500 },
    v_light_recipes: { sap: 5000 },
    v_companions: { sap: 6000 },
    v_hydro_towers: { sap: 16_000 },
    v_tower_pumps: { sap: 14_000 },
    v_stacked_trays: { sap: 17_000 },
    v_night_bloom: { sap: 19_500 },
    v_filters: { sap: 1750 },
    v_deep_bore: { sap: 3500 },
    v_fog_nets: { sap: 7500 },
    v_aquifer_map: { sap: 12_000 },
    v_closed_cycle: { sap: 15_000 },
    v_standing_run: { sap: 7000 },
    v_tally: { sap: 500 },
    v_kind_word: { dr: 25, sap: 2500 },
    v_lantern_songs: { dr: 45, sap: 4500 },
    v_feast: { supplies: 1_000_000 },
    v_common_table: { supplies: 10_000_000, al: 3000 },
    v_dreaming: { sap: 1000 },
    v_sunwell: { sap: 10_000 },
    v_sunwell_mirror: { sap: 10_000, sapEach: 5000 },
    v_library: { dr: 100 },
    v_weather_table: { sap: 12_000 },
    v_new_model: { sap: 15_000, sapEach: 2500 },
    v_standing_forecast: { dr: 50_000 },
    v_hindsight: { dr: 12_000 },
    v_rain_rhyme: { dr: 10 },
    v_seed_names: { dr: 50 },
    v_work_songs: { dr: 100 },
    v_leaf_pattern: { dr: 150 },
    v_graft_lore: { dr: 200 },
    v_reading_clouds: { dr: 250 },
    v_valley_needs: { dr: 500, al: 3000, sap: 20_000 },
    v_clean_wells: { sap: 25_000 },
    v_long_truce: { sap: 30_000, al: 15_000 },
    v_winter_stores: { sap: 50_000, al: 4500 },
    v_school: { sap: 20_000 },
    v_festival: { supplies: 40_000, suppliesDoubles: true },
    v_open_doors: { goodwill: 100 },
    v_living_machines: { sap: 45_000 },
    v_mirror_arrays: { sap: 40_000 },
    v_thaw_engines: { sap: 25_000 },
    v_soil_crawlers: { sap: 25_000 },
    v_groves: { sap: 35_000 },
    v_old_growth: { sap: 80_000 },
    v_deep_roots: { sap: 85_000 },
    v_mother_trees: { biomass: 1e21 },
    v_herd_paths: { sap: 60_000 },
    v_migration: { sap: 100_000 },
    v_symbiosis: { al: 20_000 },
    v_mycelium: { al: 36_000 },
    v_long_summer: { dr: 20_000 },
    v_the_sowing: { sap: 100_000, warmth: 5e6, biomass: 5e27 },
    v_wake_mycelium: { sap: 100_000 },
    v_bark_hulls: { sap: 100_000 },
    v_resolve: { sap: 120_000 },
    v_windward: { sap: 140000, al: 20_000 },
    v_name_gardens: { dr: 50_000 },
    v_perennial: { sap: 160_000, al: 15_000 },
    v_first_tree: { sap: 200_000, dr: 60_000, biomass: 5e31 },
    v_planting_song: { dr: 20_000, al: 8000, drEach: 3000 },
    v_favourite: { dr: 50_000 },
  } as Record<string, UpgradeCostSpec>,

  // §9 Upgrade thresholds
  reveal: {
    towersRacks: 75,
    standingRuns: 15,
    deepBoreRun: 1500,
    fogNetsRun: 2600,
    aquiferRun: 5000,
    closedCycleRun: 15_000,
    sunwellRoots: 5,
    feastSpecies: 12,
    festivalMin: 85,
    festivalMax: 99,
    openDoors: 100,
    oldGrowthGroves: 8,
    deepRootsGroves: 16,
    motherTreesGroves: 40,
    herdPathsMachines: 500,
    migrationMachines: 3000,
    symbiosisMachines: 20_000,
    longSummerMirrors: 30,
    barkHullsLost: 100,
    resolveLost: 1,
    windwardLost: 1e7,
    dreamSteps: {
      v_seed_names: 50,
      v_work_songs: 100,
      v_leaf_pattern: 150,
      v_graft_lore: 200,
      v_reading_clouds: 250,
    } as Record<string, number>,
  },
  repeats: { v_sunwell_mirror: 9, v_new_model: 7 },

  // §9.8 Failsafes
  failsafes: { rainGoodwill: 1, regrowDreams: 100_000, rewindSap: -10_000 },

  // §10 Story events
  events: {
    wakingSprouts: 100,
    wakingSupplies: 20,
    winterNeed: 1.1,
    winterSap: 500,
    gardenerGoodwill: 15,
    raidersSupplies: 0.9,
    raidersNeed: 1.2,
    raidersAlmanac: 3000,
    askGoodwill: 95,
    askDreams: 5000,
    rainBiomes: 3,
    rainPause: 30,
    rainSpores: 1.1,
    rainLight: 1.1,
    wildWorlds: 1000,
    wildUp: 1.05,
    wildDreams: 1.25,
    wildDown: 0.95,
    halfShare: 0.5,
    halfPause: 90,
    halfBoost: 1.25,
  },

  // §15 Flavour lines in the log
  flavor: { firstAfter: 40, every: [70, 130] as [number, number] },

  // §14 Timed opportunities
  opportunities: {
    firstAfter: 60,
    gap: [30, 55] as [number, number],
    harvest: { factor: 1.4, minimum: 25, duration: 40, payMult: 2 },
    handSowing: { clicks: 40, duration: 30, runs: 2 },
  },

  // §11 Achievements
  achievements: {
    thousand: 1000,
    million: 1e6,
    trillion: 1e12,
    manyHands: 10,
    decade: 10,
    phaseSap: 3000,
    trusted: 100,
    spores: 100,
    wild: 1e9,
    forecastStreak: 5,
  },
} as const;

export interface UpgradeCostSpec {
  sap?: number;
  dr?: number;
  al?: number;
  supplies?: number;
  goodwill?: number;
  biomass?: number;
  /** Stored warmth, in unit-seconds. */
  warmth?: number;
  sapEach?: number;
  drEach?: number;
  suppliesDoubles?: boolean;
}

/* ---------------------------------------------------------------- choices */

/** True when a biome boon option was picked. */
export function boon(s: GameState, optionId: string): boolean {
  for (const key in s.choices) if (s.choices[key] === optionId) return true;
  return false;
}

/** Level of a Heirloom perk, copied into the run when it starts. */
export function heirloom(s: GameState, perkId: string): number {
  return count(s, `heir.${perkId}`);
}

function product(s: GameState, table: Record<string, number>): number {
  let m = 1;
  for (const id in table) if (owns(s, id)) m *= table[id];
  return m;
}

/* --------------------------------------------------------------- seasons */

export interface SeasonSlice {
  /** Seconds into the current year. */
  t: number;
  years: number;
  /** Dial extremes held through the current year, for the Open Hand / Long View awards. */
  allShare: boolean;
  allPlant: boolean;
  /** Full light through the current winter. */
  litWinter: boolean;
}

export function seasonLengths(s: GameState): number[] {
  const S = B.seasons;
  return [
    boon(s, 'b_grass_spring') ? S.longSeason : S.length,
    S.length,
    boon(s, 'b_grass_autumn') ? S.longSeason : S.length,
    S.length,
  ];
}

export function yearLength(s: GameState): number {
  return seasonLengths(s).reduce((a, b) => a + b, 0);
}

/** 0 spring, 1 summer, 2 autumn, 3 winter, and how far through it (0..1). */
export function seasonAt(s: GameState): { index: number; progress: number; left: number } {
  const slice = s.systems.seasons as SeasonSlice | undefined;
  let t = slice?.t ?? 0;
  const lengths = seasonLengths(s);
  for (let i = 0; i < 4; i++) {
    if (t < lengths[i]) return { index: i, progress: t / lengths[i], left: lengths[i] - t };
    t -= lengths[i];
  }
  return { index: 3, progress: 1, left: 0 };
}

export function seasonGrowth(s: GameState): number {
  const i = seasonAt(s).index;
  if (i === 3) {
    if (boon(s, 'b_tundra_growth')) return 1;
    if (heirloom(s, 'heirloomEvergreen') > 0) return B.heirlooms.evergreenWinter;
  }
  return B.seasons.growth[i];
}

export function seasonTrade(s: GameState): number {
  return B.seasons.trade[seasonAt(s).index];
}

export function seasonSap(s: GameState): number {
  const i = seasonAt(s).index;
  const base = B.seasons.sap[i];
  return i === 3 && boon(s, 'b_tundra_sap') ? 1 + (base - 1) * 2 : base;
}

/** e_half / ve_half "rest" and ve_first_rain "stop to watch" pauses, then the boost. */
export function pauseMult(s: GameState): number {
  if (s.time < count(s, 'pause.until')) return 0;
  return s.eventsSeen.ve_half === 'b' ? B.events.halfBoost : 1;
}

/* ------------------------------------------------------------ §3 The Vault */

export function speciesCount(s: GameState): number {
  return count(s, 'species');
}

/** `1 + per * species`, each completed shelf of six doubling its own contribution. */
export function biodiversity(s: GameState): number {
  const per = boon(s, 'b_rain_bio') ? B.library.perSpeciesRainforest : B.library.perSpecies;
  const n = speciesCount(s);
  const shelves = Math.floor(n / B.library.shelfSize);
  return 1 + per * n + per * shelves * B.library.shelfSize;
}

export function canopyMult(s: GameState): number {
  return 1 + Math.log10(1 + Math.max(0, res(s, 'canopy').toNumber())) / B.canopy.divisor;
}

/** `canopyMult * biodiversity * seasonGrowth`, then the run's pauses and boosts. */
export function growthMult(s: GameState): number {
  return canopyMult(s) * biodiversity(s) * seasonGrowth(s) * pauseMult(s);
}

export function rackMult(s: GameState): number {
  return product(s, B.rackMult);
}

export function towerMult(s: GameState): number {
  return product(s, B.towerMult);
}

export function runSize(s: GameState): number {
  return B.water.run * product(s, B.runMult);
}

export function runPriceMult(s: GameState): number {
  if (boon(s, 'b_wet_water')) return 0;
  const summer = seasonAt(s).index === 1 && !boon(s, 'b_desert_summer');
  return summer ? B.water.summerCost : 1;
}

export function beaconLevel(s: GameState): number {
  return count(s, 'beacon') + 1;
}

export function beaconMult(s: GameState): number {
  return B.share.beaconGrowth ** (beaconLevel(s) - 1) * product(s, B.beaconEffect);
}

export function needMult(s: GameState): number {
  let m = product(s, B.needMult);
  if (s.eventsSeen.ve_first_winter === 'a') m *= B.events.winterNeed;
  if (s.eventsSeen.ve_raiders === 'a') m *= B.events.raidersNeed;
  m *= 1 + B.heirlooms.needPerLevel * heirloom(s, 'heirloomNeed');
  return m;
}

/** Need: `0.07 * (3.2 * beaconMult * needMult) ^ 2.15 * seasonTrade`, sprouts per second. */
export function need(s: GameState): number {
  const S = B.share;
  return S.needCoef * (S.needBase * beaconMult(s) * needMult(s)) ** S.needPower * seasonTrade(s);
}

export function suppliesPerShared(s: GameState): number {
  return B.share.suppliesPerShared * biodiversity(s);
}

/* ---------------------------------------------------------------- §4 Mind */

export function firstGoodwillThreshold(s: GameState): number {
  return s.eventsSeen.ve_waking === 'b'
    ? B.goodwill.earlyFirstThreshold
    : B.goodwill.fibA * B.goodwill.scale;
}

export function capacityPerRing(s: GameState): number {
  return B.sap.perRing * (boon(s, 'b_temp_sap') ? B.boons.sapCapacity : 1);
}

export function regenPerRoot(s: GameState): number {
  return B.sap.regenPerRoot * seasonSap(s);
}

export function dreamRate(s: GameState): number {
  const roots = Math.max(1, count(s, 'roots'));
  const base = (Math.log10(roots) * roots ** B.dreams.power + roots - 1) / B.dreams.divisor;
  let m = 1 + B.heirlooms.dreamsPerLevel * heirloom(s, 'heirloomDreams');
  if (boon(s, 'b_temp_dreams')) m *= B.boons.dreams;
  if (s.eventsSeen.ve_first_wild === 'a') m *= B.events.wildDreams;
  return base * m;
}

export function unspentGoodwill(s: GameState): number {
  return (
    Math.floor(res(s, 'goodwill').toNumber()) -
    count(s, 'roots') -
    count(s, 'rings') +
    count(s, 'alloc.bonus')
  );
}

/** Price of species `i` (0-based): `ceil(25 * 1.6 ^ i)` dreams, less with the rainforest boon. */
export function speciesCost(s: GameState, index: number): number {
  const base = Math.ceil(B.library.base * B.library.growth ** index);
  return boon(s, 'b_rain_cost') ? Math.ceil(base * B.boons.dreamCost) : base;
}

export function tableRoster(s: GameState): number {
  return 1 + timesBought(s, 'v_new_model');
}

export function tableEntry(s: GameState): Decimal {
  return D(
    owns(s, 'v_hindsight')
      ? B.table.entryHindsight
      : B.table.entryBase + B.table.entryPerModel * timesBought(s, 'v_new_model'),
  );
}

export function almanacMult(s: GameState): number {
  let m = owns(s, 'v_hindsight') ? B.table.hindsightMult : 1;
  if (boon(s, 'b_reef_almanac')) m *= B.boons.almanac;
  return m;
}

export function mirrorCount(s: GameState): number {
  return owns(s, 'v_sunwell') ? 1 + timesBought(s, 'v_sunwell_mirror') : 0;
}

/* -------------------------------------------------------------- §6 The Thaw */

export function machines(s: GameState): number {
  return count(s, 'engine') + count(s, 'crawler');
}

export function groveCost(owned: number): Decimal {
  const T = B.thaw;
  let mult = D(1);
  const early = Math.min(Math.floor(owned), T.groveEarlyCount);
  for (let k = 1; k <= early; k++) mult = mult.mul(T.groveEarlyBase - k);
  let from: number = T.groveEarlyCount;
  for (const step of T.groveSteps) {
    if (owned <= from) break;
    const n = Math.min(owned, step.upTo) - from;
    mult = mult.mul(Decimal.pow(step.factor, n));
    from = step.upTo;
  }
  return mult.mul(T.groveCostBase);
}

/** Old Growth x100, Deep Roots x1,000, then x1,000 per grove with Mother Trees. */
export function groveMult(s: GameState): Decimal {
  let m = D(product(s, B.groveMult));
  if (boon(s, 'b_boreal_groves')) m = m.mul(B.boons.groves);
  if (owns(s, 'v_mother_trees')) {
    m = m.mul(Decimal.pow(B.thaw.motherTreesBase, Math.min(count(s, 'grove'), B.thaw.exponentCap)));
  }
  return m;
}

/** Herd Paths x100, Migration x1,000, then doubled per machine with Symbiosis. */
export function machineMult(s: GameState): Decimal {
  let m = D(product(s, B.machineMult));
  if (owns(s, 'v_symbiosis')) {
    m = m.mul(Decimal.pow(B.thaw.symbiosisBase, Math.min(machines(s), B.thaw.exponentCap)));
  }
  return m;
}

/** Light supply: `0.5 * mirrors`, 30% less in winter. */
export function lightSupply(s: GameState): number {
  let m = seasonAt(s).index === 3 ? B.seasons.winterLight : 1;
  if (boon(s, 'b_sav_light')) m *= B.boons.mirrorLight;
  if (s.eventsSeen.ve_first_rain === 'b') m *= B.events.rainLight;
  return B.thaw.mirrorLight * count(s, 'mirror') * m;
}

export function lightDemand(s: GameState): number {
  const m = boon(s, 'b_desert_light') ? B.boons.lightDemand : 1;
  return (B.thaw.machineDemand * machines(s) + B.thaw.groveDemand * count(s, 'grove')) * m;
}

export function wellCapacity(s: GameState): number {
  return B.thaw.wellCapacity * (boon(s, 'b_sav_wells') ? B.boons.heatWells : 1);
}

export function sporeSpeed(s: GameState): number {
  let m = seasonAt(s).index === 3 ? B.seasons.winterSpores : 1;
  if (boon(s, 'b_delta_speed')) m *= B.boons.sporeSpeed;
  if (s.eventsSeen.ve_first_rain === 'a') m *= B.events.rainSpores;
  return m;
}

export function iceMelted(s: GameState): number {
  const melted = s.stats['ice.melted'];
  return melted ? Math.min(1, melted.div(B.thaw.ice).toNumber()) : 0;
}

export function biomesRestored(s: GameState): number {
  return Math.floor(iceMelted(s) * B.thaw.biomes + 1e-9);
}

/* ------------------------------------------------------------ §7 The Sowing */

export function arkTrustCost(trust: number): number {
  return Math.floor((trust + 1) ** B.sowing.trustCostPower * B.sowing.trustCostScale);
}

export function transitLoss(s: GameState, hull: number): number {
  const base = 1 / (B.sowing.hullCoef * hull ** B.sowing.hullPower + 1);
  return owns(s, 'v_bark_hulls') ? base * B.sowing.barkHullsMult : base;
}

export function wildingRate(s: GameState, trust: number): number {
  let m = boon(s, 'b_old_wild') ? B.boons.wilding : 1;
  if (s.eventsSeen.ve_first_wild === 'a') m *= B.events.wildUp;
  if (s.eventsSeen.ve_first_wild === 'b') m *= B.events.wildDown;
  return B.sowing.wilding * trust ** B.sowing.wildingPower * m;
}

export function frontStrength(s: GameState, resolve: number, sail: number): number {
  return resolve * (owns(s, 'v_windward') ? 1 + B.sowing.front.windwardPerSail * sail : 1);
}

export function reachShare(s: GameState): number {
  const explored = s.stats.explored;
  return explored ? Math.min(1, explored.div(B.sowing.reach).toNumber()) : 0;
}
