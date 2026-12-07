import { D } from '../../engine/decimal';
import { addRes, count, owns, requestRestart, res, stat, timesBought } from '../../engine/state';
import type { Cost, GameState, UpgradeDef } from '../../engine/types';
import { enterAct2, enterAct3 } from './acts';
import { B, machines, runSize, speciesCount, type UpgradeCostSpec } from './balance';
import { arks } from './world';

export function costFn(spec: UpgradeCostSpec): UpgradeDef['cost'] {
  return (bought: number): Cost[] => {
    const out: Cost[] = [];
    if (spec.supplies !== undefined) {
      out.push({
        resource: 'supplies',
        amount: D(spec.supplies).mul(spec.suppliesDoubles ? 2 ** bought : 1),
      });
    }
    if (spec.goodwill !== undefined) out.push({ resource: 'goodwill', amount: D(spec.goodwill) });
    if (spec.biomass !== undefined) out.push({ resource: 'biomass', amount: D(spec.biomass) });
    if (spec.warmth !== undefined) out.push({ resource: 'warmth', amount: D(spec.warmth) });
    if (spec.dr !== undefined)
      out.push({ resource: 'dreams', amount: D(spec.dr + (spec.drEach ?? 0) * bought) });
    if (spec.al !== undefined) out.push({ resource: 'almanac', amount: D(spec.al) });
    if (spec.sap !== undefined)
      out.push({ resource: 'sap', amount: D(spec.sap + (spec.sapEach ?? 0) * bought) });
    return out;
  };
}

interface Extra {
  requires?: string[];
  hint?: string;
  maxBuys?: number;
  confirm?: boolean;
  apply?(s: GameState): void;
}

function up(
  n: number,
  id: string,
  name: string,
  branch: string,
  description: string,
  visible: (s: GameState) => boolean,
  extra: Extra = {},
): UpgradeDef {
  const goodwill = B.goodwillGain[id];
  const custom = extra.apply;
  return {
    id,
    n,
    name,
    branch,
    description,
    requires: extra.requires,
    hint: extra.hint,
    maxBuys: extra.maxBuys,
    confirm: extra.confirm,
    visible,
    cost: costFn(B.upgradeCosts[id]),
    apply(s) {
      if (goodwill) addRes(s, 'goodwill', goodwill);
      custom?.(s);
    },
  };
}

const after = (id: string) => (s: GameState) => owns(s, id);
const dreamsAt = (id: string) => (s: GameState) =>
  owns(s, 'v_dreaming') && res(s, 'dreams').gte(B.reveal.dreamSteps[id]);
const R = B.reveal;
const lost = (id: string) => (s: GameState) => stat(s, id);

/** §9: all 63 upgrades, ids and costs from the design doc. */
export const upgrades: UpgradeDef[] = [
  // 9.1 Growth
  up(
    1,
    'v_rack_timers',
    'Rack Timers',
    'growth',
    'Grow Racks x1.25.',
    (s) => count(s, 'rack') >= 1,
    { hint: '1 Grow Rack' },
  ),
  up(2, 'v_root_mist', 'Root Mist', 'growth', 'Grow Racks x1.5.', after('v_rack_timers'), {
    requires: ['v_rack_timers'],
  }),
  up(3, 'v_light_recipes', 'Light Recipes', 'growth', 'Grow Racks x1.75.', after('v_root_mist'), {
    requires: ['v_root_mist'],
  }),
  up(4, 'v_companions', 'Companion Planting', 'growth', 'Grow Racks x6.', after('v_leaf_pattern'), {
    requires: ['v_light_recipes', 'v_leaf_pattern'],
  }),
  up(
    5,
    'v_hydro_towers',
    'Hydro Towers',
    'growth',
    'Unlocks the Hydro Tower: 500 sprouts per second each.',
    (s) => count(s, 'rack') >= R.towersRacks,
    { hint: `${R.towersRacks} Grow Racks` },
  ),
  up(6, 'v_tower_pumps', 'Tower Pumps', 'growth', 'Hydro Towers x1.25.', after('v_hydro_towers'), {
    requires: ['v_hydro_towers'],
  }),
  up(
    7,
    'v_stacked_trays',
    'Stacked Trays',
    'growth',
    'Hydro Towers x1.5.',
    after('v_tower_pumps'),
    { requires: ['v_tower_pumps'] },
  ),
  up(8, 'v_night_bloom', 'Night Bloom', 'growth', 'Hydro Towers x2.', after('v_stacked_trays'), {
    requires: ['v_stacked_trays'],
  }),

  // 9.2 Water
  up(
    9,
    'v_filters',
    'Clean Filters',
    'water',
    'Water runs bring 1.5x.',
    (s) => count(s, 'run') >= 1,
    { hint: '1 water run' },
  ),
  up(10, 'v_deep_bore', 'Deep Bore', 'water', 'Runs x1.75.', (s) => runSize(s) >= R.deepBoreRun, {
    requires: ['v_filters'],
  }),
  up(11, 'v_fog_nets', 'Fog Nets', 'water', 'Runs x2.', (s) => runSize(s) >= R.fogNetsRun, {
    requires: ['v_deep_bore'],
  }),
  up(12, 'v_aquifer_map', 'Aquifer Map', 'water', 'Runs x3.', (s) => runSize(s) >= R.aquiferRun, {
    requires: ['v_fog_nets'],
  }),
  up(
    13,
    'v_closed_cycle',
    'Closed Cycle',
    'water',
    'Runs x10.',
    (s) => runSize(s) >= R.closedCycleRun,
    { requires: ['v_aquifer_map'] },
  ),
  up(
    14,
    'v_standing_run',
    'Standing Run',
    'water',
    'Water is fetched automatically when it runs out.',
    (s) => count(s, 'run') >= R.standingRuns,
    { hint: `${R.standingRuns} water runs` },
  ),

  // 9.3 Sharing
  up(
    15,
    'v_tally',
    'Tally Board',
    'sharing',
    'Supplies per second and dial projections.',
    () => true,
  ),
  up(16, 'v_kind_word', 'A Kind Word', 'sharing', 'Beacon effect x1.5.', after('v_seed_names'), {
    requires: ['v_seed_names'],
  }),
  up(
    17,
    'v_lantern_songs',
    'Lantern Songs',
    'sharing',
    'Beacon effect x2.',
    after('v_work_songs'),
    { requires: ['v_kind_word', 'v_work_songs'] },
  ),
  up(
    18,
    'v_feast',
    'Founding Feast',
    'sharing',
    'The whole valley eats together. Need x5, +1 goodwill.',
    (s) => speciesCount(s) >= R.feastSpecies,
    { requires: ['v_library'], hint: `${R.feastSpecies} species discovered` },
  ),
  up(
    19,
    'v_common_table',
    'The Common Table',
    'sharing',
    'Need x10, +1 goodwill.',
    after('v_feast'),
    { requires: ['v_feast'] },
  ),

  // 9.4 Mind
  up(
    20,
    'v_dreaming',
    'Dreaming',
    'mind',
    'Full sap turns into dreams.',
    // Shown as soon as the Mind wakes, so the road to the Library is visible from the start.
    () => true,
  ),
  up(
    21,
    'v_sunwell',
    'Sunwell',
    'mind',
    'Opens the Sunwell with 1 mirror.',
    (s) => count(s, 'roots') >= B.sunwell.unlockRoots,
    { hint: `${B.sunwell.unlockRoots} roots` },
  ),
  up(22, 'v_sunwell_mirror', 'Extra Mirror', 'mind', '+1 mirror. Repeatable.', after('v_sunwell'), {
    requires: ['v_sunwell'],
    maxBuys: B.repeats.v_sunwell_mirror,
  }),
  up(
    23,
    'v_library',
    'Species Library',
    'mind',
    'Opens the library of the vault.',
    after('v_dreaming'),
    { requires: ['v_dreaming'] },
  ),
  up(
    24,
    'v_weather_table',
    'Weather Table',
    'mind',
    'Opens the table with GUESS.',
    after('v_reading_clouds'),
    { requires: ['v_reading_clouds'] },
  ),
  up(
    25,
    'v_new_model',
    'New Model',
    'mind',
    'Adds the next forecasting model. Entry +1,000 sap.',
    after('v_weather_table'),
    { requires: ['v_weather_table'], maxBuys: B.repeats.v_new_model },
  ),
  up(
    26,
    'v_standing_forecast',
    'Standing Forecast',
    'mind',
    'Forecasts restart automatically.',
    (s) => owns(s, 'v_weather_table') && res(s, 'goodwill').gte(B.table.autoGoodwill),
    { requires: ['v_weather_table'], hint: `Goodwill ${B.table.autoGoodwill}` },
  ),
  up(
    27,
    'v_hindsight',
    'Hindsight',
    'mind',
    'Almanac x2. Entry becomes 16,000 sap.',
    (s) => timesBought(s, 'v_new_model') >= B.repeats.v_new_model,
    { requires: ['v_new_model'], hint: '8 models' },
  ),

  // 9.5 Goodwill
  up(
    28,
    'v_rain_rhyme',
    'A Rhyme for Rain',
    'goodwill',
    'The children sing it. +1 goodwill.',
    after('v_dreaming'),
    { requires: ['v_dreaming'] },
  ),
  up(
    29,
    'v_seed_names',
    'The Naming of Seeds',
    'goodwill',
    'Every seed gets a name. +1 goodwill.',
    dreamsAt('v_seed_names'),
    { requires: ['v_rain_rhyme'], hint: '50 dreams' },
  ),
  up(
    30,
    'v_work_songs',
    'Work Songs',
    'goodwill',
    'Something to hum in the rows. +1 goodwill.',
    dreamsAt('v_work_songs'),
    { requires: ['v_seed_names'], hint: '100 dreams' },
  ),
  up(
    31,
    'v_leaf_pattern',
    'Pattern of Leaves',
    'goodwill',
    'Learn how leaves share the light. +1 goodwill.',
    dreamsAt('v_leaf_pattern'),
    { requires: ['v_work_songs'], hint: '150 dreams' },
  ),
  up(
    32,
    'v_graft_lore',
    'Graft Lore',
    'goodwill',
    'Old knowledge, written down. +1 goodwill.',
    dreamsAt('v_graft_lore'),
    { requires: ['v_leaf_pattern'], hint: '200 dreams' },
  ),
  up(
    33,
    'v_reading_clouds',
    'Reading Clouds',
    'goodwill',
    'Guess tomorrow. +1 goodwill.',
    dreamsAt('v_reading_clouds'),
    { requires: ['v_graft_lore'], hint: '250 dreams' },
  ),
  up(
    34,
    'v_valley_needs',
    'What the Valley Needs',
    'goodwill',
    'Ask them. +1 goodwill, and four works of care.',
    (s) => res(s, 'almanac').gte(1),
    { requires: ['v_weather_table'], hint: 'Win almanac at the table' },
  ),
  up(35, 'v_clean_wells', 'Clean Wells', 'goodwill', '+10 goodwill.', after('v_valley_needs'), {
    requires: ['v_valley_needs'],
  }),
  up(
    36,
    'v_long_truce',
    'The Long Truce',
    'goodwill',
    'The two villages stop arguing. +12 goodwill.',
    after('v_valley_needs'),
    { requires: ['v_valley_needs'] },
  ),
  up(
    37,
    'v_winter_stores',
    'Winter Stores',
    'goodwill',
    'Nobody goes hungry in winter. +15 goodwill.',
    after('v_valley_needs'),
    { requires: ['v_valley_needs'] },
  ),
  up(
    38,
    'v_school',
    'A School',
    'goodwill',
    'The one they thank you for. +20 goodwill.',
    after('v_valley_needs'),
    { requires: ['v_valley_needs'] },
  ),
  up(
    39,
    'v_festival',
    'Harvest Festival',
    'goodwill',
    '+1 goodwill. The cost doubles each time.',
    (s) => res(s, 'goodwill').gte(R.festivalMin) && res(s, 'goodwill').lte(R.festivalMax),
    { hint: `Goodwill ${R.festivalMin} to ${R.festivalMax}`, maxBuys: Number.MAX_SAFE_INTEGER },
  ),
  up(
    40,
    'v_open_doors',
    'Open the Doors',
    'goodwill',
    'The valley moves in. Ends Act 1.',
    (s) => s.act === 1 && res(s, 'goodwill').gte(R.openDoors),
    { hint: `Goodwill ${R.openDoors}`, confirm: true, apply: enterAct2 },
  ),

  // 9.6 Act 2
  up(
    41,
    'v_living_machines',
    'Living Machines',
    'thaw',
    'Machines can be grown from biomass.',
    (s) => s.act >= 2 && owns(s, 'v_graft_lore'),
    { hint: 'Act 2 and Graft Lore' },
  ),
  up(
    42,
    'v_mirror_arrays',
    'Mirror Arrays',
    'thaw',
    'Unlocks Mirror Arrays and Heat Wells.',
    after('v_living_machines'),
    { requires: ['v_living_machines'] },
  ),
  up(
    43,
    'v_thaw_engines',
    'Thaw Engines',
    'thaw',
    'Unlocks Thaw Engines.',
    after('v_mirror_arrays'),
    { requires: ['v_mirror_arrays'] },
  ),
  up(
    44,
    'v_soil_crawlers',
    'Soil Crawlers',
    'thaw',
    'Unlocks Soil Crawlers.',
    after('v_mirror_arrays'),
    { requires: ['v_mirror_arrays'] },
  ),
  up(
    45,
    'v_groves',
    'Groves',
    'thaw',
    'Unlocks Groves.',
    (s) => owns(s, 'v_thaw_engines') && owns(s, 'v_soil_crawlers'),
    { requires: ['v_thaw_engines', 'v_soil_crawlers'] },
  ),
  up(
    46,
    'v_old_growth',
    'Old Growth',
    'thaw',
    'Groves x100.',
    (s) => count(s, 'grove') >= R.oldGrowthGroves,
    { requires: ['v_groves'], hint: `${R.oldGrowthGroves} Groves` },
  ),
  up(
    47,
    'v_deep_roots',
    'Deep Roots',
    'thaw',
    'Groves x1,000.',
    (s) => count(s, 'grove') >= R.deepRootsGroves,
    { requires: ['v_old_growth'], hint: `${R.deepRootsGroves} Groves` },
  ),
  up(
    48,
    'v_mother_trees',
    'Mother Trees',
    'thaw',
    'Each Grove adds x1,000 to all Groves.',
    (s) => count(s, 'grove') >= R.motherTreesGroves,
    { requires: ['v_deep_roots'], hint: `${R.motherTreesGroves} Groves` },
  ),
  up(
    49,
    'v_herd_paths',
    'Herd Paths',
    'thaw',
    'Engines and Crawlers x100.',
    (s) => machines(s) >= R.herdPathsMachines,
    { requires: ['v_groves'], hint: `${R.herdPathsMachines} machines` },
  ),
  up(
    50,
    'v_migration',
    'Migration',
    'thaw',
    'Engines and Crawlers x1,000.',
    (s) => machines(s) >= R.migrationMachines,
    { requires: ['v_herd_paths'], hint: `${R.migrationMachines.toLocaleString('en-US')} machines` },
  ),
  up(
    51,
    'v_symbiosis',
    'Symbiosis',
    'thaw',
    'Each machine added doubles all machine output.',
    (s) => machines(s) >= R.symbiosisMachines,
    { requires: ['v_migration'], hint: `${R.symbiosisMachines.toLocaleString('en-US')} machines` },
  ),
  up(
    52,
    'v_mycelium',
    'The Mycelium',
    'thaw',
    'Something under the soil is listening. Opens the Mycelium.',
    (s) => s.act >= 2 && machines(s) >= B.mycelium.unlockMachines,
    { requires: ['v_groves'], hint: `${B.mycelium.unlockMachines} machines` },
  ),
  up(
    53,
    'v_long_summer',
    'Long Summer',
    'thaw',
    'Performance climbs while fully lit.',
    (s) => count(s, 'mirror') >= R.longSummerMirrors,
    { requires: ['v_mirror_arrays'], hint: `${R.longSummerMirrors} Mirror Arrays` },
  ),
  up(
    54,
    'v_the_sowing',
    'The Sowing',
    'thaw',
    'The planet is alive. Send seeds to the others. Ends Act 2.',
    (s) => s.act === 2 && res(s, 'ice').lte(0) && stat(s, 'ice.melted').gt(0),
    { requires: ['v_groves'], hint: 'No ice left', confirm: true, apply: enterAct3 },
  ),

  // 9.7 Act 3
  up(
    55,
    'v_wake_mycelium',
    'Wake the Mycelium',
    'sowing',
    'Restores the Mycelium.',
    (s) => s.act >= 3 && machines(s) >= B.sowing.wakeMachines,
    { hint: `Act 3 and ${B.sowing.wakeMachines} machines` },
  ),
  up(
    56,
    'v_bark_hulls',
    'Bark Hulls',
    'sowing',
    'Transit losses halved.',
    (s) => lost('lost.transit')(s).gte(R.barkHullsLost),
    { hint: `${R.barkHullsLost} arks lost in transit` },
  ),
  up(
    57,
    'v_resolve',
    'Resolve',
    'sowing',
    'Unlocks the Resolve stat.',
    (s) => lost('lost.blight')(s).gte(R.resolveLost),
    { hint: 'Lose an ark to the Blight' },
  ),
  up(
    58,
    'v_windward',
    'Windward',
    'sowing',
    'Sail adds to front strength.',
    (s) => lost('lost.blight')(s).gte(R.windwardLost),
    { requires: ['v_resolve'], hint: '10 million arks lost to the Blight' },
  ),
  up(
    59,
    'v_name_gardens',
    'Name the Gardens',
    'sowing',
    'Fronts are named. Ark trust cap +5.',
    (s) => lost('lost.blight')(s).gte(R.windwardLost),
    { requires: ['v_resolve'], hint: '10 million arks lost to the Blight' },
  ),
  up(
    60,
    'v_perennial',
    'Perennial',
    'sowing',
    '+10 vigor per consecutive hold.',
    after('v_name_gardens'),
    { requires: ['v_name_gardens'] },
  ),
  up(
    61,
    'v_first_tree',
    'The First Tree',
    'sowing',
    'Plant it where the vault was. +50,000 vigor.',
    after('v_name_gardens'),
    {
      requires: ['v_name_gardens'],
      apply: (s) => addRes(s, 'vigor', B.sowing.firstTreeVigor),
    },
  ),
  up(
    62,
    'v_planting_song',
    'Planting Song',
    'sowing',
    '+10,000 vigor. Repeatable.',
    (s) => owns(s, 'v_name_gardens') && arks.trust(s) >= arks.cap(s),
    {
      requires: ['v_name_gardens'],
      hint: 'Ark trust at its cap',
      maxBuys: Number.MAX_SAFE_INTEGER,
      apply: (s) => addRes(s, 'vigor', B.sowing.plantingSongVigor),
    },
  ),
  up(
    63,
    'v_favourite',
    'A Favourite Model',
    'sowing',
    'The table pays 50,000, 30,000 or 20,000 extra for 1st, 2nd or 3rd.',
    (s) =>
      s.act >= 3 &&
      timesBought(s, 'v_new_model') >= B.repeats.v_new_model &&
      res(s, 'almanac').lt(arks.cost(s)),
    { hint: 'Act 3, 8 models, trust point out of reach' },
  ),
];

/** §9.8 failsafes. */
export function makeFailsafes(runPrice: (s: GameState) => number): UpgradeDef[] {
  const F = B.failsafes;
  const base = { n: 0, branch: 'failsafe' };
  return [
    {
      ...base,
      id: 'vf_rain',
      name: 'Ask for Rain',
      description: 'The valley carries water up for you.',
      visible: (s) =>
        s.act === 1 &&
        res(s, 'water').lt(1) &&
        res(s, 'nursery').lt(1) &&
        res(s, 'supplies').lt(runPrice(s)),
      cost: () => [{ resource: 'goodwill', amount: D(F.rainGoodwill) }],
      apply: (s) => addRes(s, 'water', runSize(s)),
    },
    {
      ...base,
      id: 'vf_cutting',
      name: 'Take a Cutting',
      description: 'Give up 10 rings of memory for a store of biomass.',
      visible: (s) =>
        s.act === 3 &&
        !s.flags['gone.arks'] &&
        res(s, 'arks').lt(1) &&
        res(s, 'biomass').lt(B.sowing.launchCost) &&
        count(s, 'rings') >= B.sowing.cuttingRings,
      cost: () => [],
      apply: (s) => {
        s.counts.rings = count(s, 'rings') - B.sowing.cuttingRings;
        addRes(s, 'biomass', B.sowing.cuttingBiomass);
      },
    },
    {
      ...base,
      id: 'vf_regrow',
      name: 'Regrow',
      description: 'Refunds every root and ring as goodwill.',
      visible: (s) => s.act === 1 && res(s, 'dreams').gte(F.regrowDreams),
      cost: () => [{ resource: 'dreams', amount: D(F.regrowDreams) }],
      apply: (s) => {
        s.counts.roots = 1;
        s.counts.rings = 1;
        s.counts['alloc.bonus'] = 0;
      },
    },
    {
      ...base,
      id: 'vf_rewind',
      name: 'Begin Again',
      description: 'Your sap is deep below zero. Start the run again.',
      confirm: true,
      visible: (s) => res(s, 'sap').lte(F.rewindSap),
      cost: () => [],
      apply: (s) => requestRestart(s),
    },
  ];
}
