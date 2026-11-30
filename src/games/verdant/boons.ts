import type { ChoiceOptionDef, ChoicePointDef, GameState } from '../../engine/types';
import { B, biomesRestored } from './balance';

const none = () => undefined;
const opt = (id: string, name: string, description: string): ChoiceOptionDef => ({
  id,
  name,
  description,
  apply: none,
});

/** §5: biome `k` offers its two boons when restored. */
function biome(k: number, name: string, a: ChoiceOptionDef, b: ChoiceOptionDef): ChoicePointDef {
  return {
    id: `boon_${k}`,
    title: `${name} restored · choose a boon`,
    trigger: (s: GameState) => s.act >= 2 && biomesRestored(s) >= k,
    options: [a, b],
  };
}

const pct = (m: number) => `${Math.round(Math.abs(m - 1) * 100)}%`;
const X = B.boons;

export const boons: ChoicePointDef[] = [
  biome(
    1,
    'Tundra',
    opt('b_tundra_growth', 'Thaw-Hardy', 'Winter no longer slows growth.'),
    opt('b_tundra_sap', 'Long Nights', 'The winter sap bonus is doubled.'),
  ),
  biome(
    2,
    'Boreal forest',
    opt('b_boreal_groves', 'Taiga', `Groves +${pct(X.groves)}.`),
    opt('b_boreal_crawlers', 'Leaf Litter', `Soil Crawlers +${pct(X.crawlers)}.`),
  ),
  biome(
    3,
    'Wetland',
    opt('b_wet_engines', 'Peat Warmth', `Thaw Engines +${pct(X.engines)}.`),
    opt('b_wet_water', 'High Water', 'Water costs nothing.'),
  ),
  biome(
    4,
    'Grassland',
    opt('b_grass_spring', 'Long Spring', `Spring lasts ${B.seasons.longSeason} s.`),
    opt('b_grass_autumn', 'Long Autumn', `Autumn lasts ${B.seasons.longSeason} s.`),
  ),
  biome(
    5,
    'Temperate forest',
    opt('b_temp_dreams', 'Deep Shade', `Dreams +${pct(X.dreams)}.`),
    opt('b_temp_sap', 'Heartwood', `Sap capacity +${pct(X.sapCapacity)}.`),
  ),
  biome(
    6,
    'River delta',
    opt('b_delta_speed', 'Silt', `Spores arrive ${pct(X.sporeSpeed)} faster.`),
    opt('b_delta_size', 'Braided Channels', `Each spore gift is ${X.sporeSize} bigger.`),
  ),
  biome(
    7,
    'Savanna',
    opt('b_sav_light', 'Open Sky', `Mirror Arrays give ${pct(X.mirrorLight)} more light.`),
    opt('b_sav_wells', 'Warm Earth', 'Heat Wells hold twice as much.'),
  ),
  biome(
    8,
    'Desert',
    opt('b_desert_light', 'Sun-Hardened', `Machines need ${pct(X.lightDemand)} less light.`),
    opt('b_desert_summer', 'Cool Summers', 'Summer has no downside.'),
  ),
  biome(
    9,
    'Rainforest',
    opt('b_rain_bio', 'Teeming', 'Each species adds 0.10 biodiversity.'),
    opt('b_rain_cost', 'Easy Finds', `Species cost ${pct(X.dreamCost)} fewer dreams.`),
  ),
  biome(
    10,
    'Reef',
    opt('b_reef_almanac', 'Tide Tables', `Almanac +${pct(X.almanac)}.`),
    opt('b_reef_sun', 'Bright Shallows', `Sunwell gains +${pct(X.sunGain)}; losses halved.`),
  ),
  biome(
    11,
    'Mountain',
    opt('b_mount_hull', 'Granite', `Arks start with ${X.startStats} Hull.`),
    opt('b_mount_sail', 'Updraft', `Arks start with ${X.startStats} Sail.`),
  ),
  biome(
    12,
    'Old-growth',
    opt('b_old_wild', 'Patience', `Wilding ${pct(X.wilding)} slower.`),
    opt('b_old_resolve', 'Deep Roots', `Arks start with ${X.startStats} Resolve.`),
  ),
];
