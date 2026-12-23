# Verdant Protocol — Game Design

Every system, formula, upgrade, story event and achievement. Numbers are starting values and
live in `src/games/verdant/balance.ts`. Rates are **per second**.

Verdant reuses engine modules from IdleClips where the mechanics match. Section 13 maps each
system to its module.

## 1. Summary

The player is WARDEN, caretaker AI of Seed Vault 9. Its instruction is "keep them alive".

| Act | Name | Scene | Currency | Ends when |
|---|---|---|---|---|
| 1 | The Vault | Greenhouse cross-section with a valley map | Supplies | Goodwill reaches 100 and the player buys *Open the Doors* |
| 2 | The Thaw | Globe with 12 biomes | Biomass | The whole planet is restored and the player buys *The Sowing* |
| 3 | The Sowing | Star map of grey worlds turning green | Biomass | Every reachable world is alive |
| End | The Question | The First Tree | Sap | The player keeps tending or lets it grow wild |

## 2. Resources

| Id | Name | Acts | Earned by | Spent on |
|---|---|---|---|---|
| `sprouts` | Sprouts grown (lifetime) | All | All growth | Nothing; drives goodwill and milestones |
| `nursery` | Sprouts waiting | 1 | Growth | Shared or planted according to the dial |
| `canopy` | Canopy | 1 | Planted sprouts | Nothing; multiplies growth |
| `biomass` | Biomass | 2, 3 | Groves | Machines, arks, some upgrades |
| `water` | Water (litres) | All | Water runs, later meltwater | 1 L per sprout |
| `supplies` | Supplies | 1 | Sharing | Water, racks, beacons, festivals |
| `goodwill` | Goodwill | 1 | Sprout thresholds, upgrades | Roots, rings; 100 to end Act 1 |
| `sap` | Sap | All | Roots | Most upgrades, forecast entry |
| `dreams` | Dreams | All | Roots while sap is full | Species, upgrades, soothing the Mycelium |
| `almanac` | Almanac | All | Weather Table | Upgrades, ark trust |
| `spores` | Spores | 2, 3 | The Mycelium | Roots and rings after Act 1 |
| `vigor` | Vigor | 3 | Holding Blight fronts | Ark trust cap |

## 3. Act 1: The Vault

### 3.1 Growing

| Quantity | Formula | Start |
|---|---|---|
| Germinate (click) | +1 sprout to the nursery, -1 L water | water 1,000 L |
| Growth multiplier | `canopyMult * biodiversity * seasonGrowth * upgrades` | 1 |
| Canopy multiplier | `1 + log10(1 + canopy) / 3` | 1 |
| Biodiversity | `1 + 0.08 * speciesDiscovered` | 1 |

### 3.2 Share or plant

One dial from 0% (plant everything) to 100% (share everything). Default 50%.

| Quantity | Formula |
|---|---|
| Sprouts leaving the nursery | All of them, every second |
| Shared | `leaving * dial`, up to Need. Sprouts above Need stay in the nursery. |
| Planted | `leaving * (1 - dial)`, added to `canopy` |
| Need | `0.07 * (3.2 * beaconMult * needMult) ^ 2.15 * seasonTrade` sprouts per second |
| Beacon multiplier | `1.25 ^ (beaconLevel - 1) * beaconEffect` |
| Supplies earned | `shared * 0.25 * biodiversity` |

The dial card shows two live projections side by side: supplies per minute at the current
setting, and growth multiplier in 5 minutes at the current setting.

### 3.3 Water

| Quantity | Formula |
|---|---|
| Water run | 1,000 L, multiplied by water upgrades |
| Run cost | `ceil(base + 6 * sin(t / 7))` supplies, base 40, +0.05 per run, easing back toward 32 |
| Season | Summer raises run cost by 25% |
| Standing run | After `v_standing_run`: a run is bought automatically at 0 L |

### 3.4 Racks and beacons

| Item | Cost of the next one | Output |
|---|---|---|
| Grow Rack | `3 + 1.1 ^ owned` supplies | 1 sprout/s each, times `rackMult` and the growth multiplier |
| Hydro Tower | `500 * 1.07 ^ owned` supplies | 500 sprouts/s each, times `towerMult` and the growth multiplier |
| Beacon | `100 * 2 ^ (beaconLevel - 1)` supplies | Raises `beaconLevel` by 1; a new settlement lights up on the valley map |

### 3.5 Seasons

A year is 6 minutes: four seasons of 90 seconds. The season ring sits in the top bar for
the whole game.

| Season | Growth | Trade (Need) | Water cost | Sap regeneration |
|---|---|---|---|---|
| Spring | x 1.5 | x 1.0 | x 1.0 | x 1.0 |
| Summer | x 1.0 | x 1.0 | x 1.25 | x 1.0 |
| Autumn | x 1.0 | x 1.5 | x 1.0 | x 1.0 |
| Winter | x 0.5 | x 1.0 | x 1.0 | x 1.5 |

The intended play: plant in spring, share in autumn, think in winter.

### 3.6 Unlock order

1. Grow Racks appear when supplies first reach 3.
2. The Mind panel appears at 700 sprouts, or sooner if the player has no water, an empty
   nursery and cannot afford a run.
3. The Research map opens with the Mind panel.

## 4. Mind

### 4.1 Goodwill

- Start: 2 goodwill, 1 root, 1 ring.
- +1 goodwill each time lifetime sprouts pass a Fibonacci threshold times 300 (900, 1.5k,
  2.4k, 3.9k and so on).
- Each point buys one root (speed) or one ring (capacity).
- After Act 1, Mycelium spores are spent on roots and rings instead.

### 4.2 Sap

| Quantity | Formula |
|---|---|
| Capacity | `rings * 1,000` |
| Regeneration | `24 * roots * seasonSap` per second |
| Overflow | Sap above capacity (from the Sunwell) decays at 5% per second after 8 s |

### 4.3 Dreams

Off until `v_dreaming`. Accrue only while sap is at capacity.

| Quantity | Formula |
|---|---|
| Rate | `(log10(roots) * roots ^ 1.1 + roots - 1) / 1.6 * (1 + 0.1 * heirloomDreams)` per second |

### 4.4 Species Library

Opened by `v_library`. 24 species in four shelves of six: Pioneers, Grasses, Trees, Flowers.
Each discovery costs Dreams and permanently adds 0.08 to biodiversity.

| Quantity | Formula |
|---|---|
| Cost of species `i` (0-based) | `ceil(25 * 1.6 ^ i)` dreams |
| First | 25 dreams |
| Twelfth | about 4,400 dreams |
| Last | about 1,240,000 dreams |
| Shelf bonus | Completing a shelf doubles that shelf's contribution (0.16 per species) |
| Full library | Biodiversity 4.84 with all four shelf bonuses (2.92 without them) |

Species, in discovery order: Lichen, Moss, Clover, Fireweed, Lupin, Alder; Fescue, Rye,
Sedge, Bluestem, Reed, Bamboo; Birch, Willow, Pine, Oak, Cedar, Redwood; Poppy, Aster,
Yarrow, Foxglove, Sunflower, Orchid.

Each species has an illustrated card (`docs/ART.md`). Undiscovered cards show a silhouette.

### 4.5 Weather Table

The same tournament engine as IdleClips' Sim Arena, presented as eight forecasting models
competing on a random 2 x 2 sky grid. The player backs one model.

| Quantity | Formula |
|---|---|
| Entry | 1,000 sap, +1,000 per model added. `v_hindsight` sets it to 16,000. |
| Almanac won | `backedScore * almanacMult * max(1, modelsBeaten)` |
| Placement bonus | With `v_favourite`: +50,000, +30,000, +20,000 |

Models: GUESS, CLEAR, RAIN, HOPEFUL, KINDLY, WARY, YESTERDAY, CONTRARY. Rules match COIN,
ALWAYS-A, ALWAYS-B, GRAB, GIFT, HEDGE, MIRROR, COUNTER in order.

### 4.6 Sunwell

The same timing mini-game as Resonance. Up to 10 mirrors swing on sine waves; pressing
**Catch** adds `ceil(sum * 360)` sap. The well glows gold when the sum is high and dims
when it is negative.

## 5. Biome boons

Verdant has no Directives. Its build choices come in Act 2: each of the 12 biomes offers 2
boons when restored. Biomes restore in this order.

| # | Biome | Boon A | Boon B |
|---|---|---|---|
| 1 | Tundra | Winter growth penalty removed | Winter sap bonus doubled |
| 2 | Boreal forest | Groves +50% | Soil Crawlers +50% |
| 3 | Wetland | Thaw Engines +50% | Water costs nothing |
| 4 | Grassland | Spring lasts 120 s (year becomes 6:30) | Autumn lasts 120 s |
| 5 | Temperate forest | Dreams +30% | Sap capacity +25% |
| 6 | River delta | Mycelium spores 25% faster | Spore size +1 |
| 7 | Savanna | Mirror Arrays +25% light | Heat Wells hold twice as much |
| 8 | Desert | Light demand of machines -20% | Summer has no downside |
| 9 | Rainforest | Biodiversity bonus per species 0.08 to 0.10 | All dream costs -15% |
| 10 | Reef | Almanac +50% | Sunwell gain +50%, losses halved |
| 11 | Mountain | Arks start with 2 Hull | Arks start with 2 Sail |
| 12 | Old-growth | Wilding rate -30% | Arks start with 2 Resolve |

## 6. Act 2: The Thaw

Buying *Open the Doors* ends trade. The settlers move in, goodwill and rack counts reset,
and biomass becomes the currency. Act 2 starts with at
least 2 x 10^8 biomass, enough for one of each machine.

### 6.1 Chain

| Stage | Machine | Rate per unit | Cost of the next one (biomass) |
|---|---|---|---|
| Ice to meltwater | Thaw Engine | 5.2 x 10^9 L/s | `(owned + 1) ^ 2.25 * 1e6` |
| Meltwater to soil | Soil Crawler | 3.2 x 10^9 units/s | `(owned + 1) ^ 2.25 * 1e6` |
| Soil to biomass | Grove | 2 x 10^11 biomass/s | Starts at 1e8, same step factors as IdleClips foundries |
| Light | Mirror Array | 0.5 units | `(owned + 1) ^ 2.78 * 1e8`, first one 1e7 |
| Stored warmth | Heat Well | 10,000 unit-seconds | `(owned + 1) ^ 2.54 * 1e7`, first one 1e6 |

The planet holds 6 x 10^27 L of ice. All rates take the season growth multiplier.

### 6.2 Light

Same rules as IdleClips power. Light demand is 0.01 per Thaw Engine or Soil Crawler and 2
per Grove. Winter cuts Mirror Array output by 30%, which makes Heat Wells matter once a year.

### 6.3 The Mycelium

Unlocked by `v_mycelium` at 200 machines. A slider from Grow to Listen (0 to 200).

| Quantity | Formula |
|---|---|
| Machine output | Multiplied by `(200 - slider) / 100` |
| Spore progress | `ln(machines) * slider` points per second; a spore arrives at 50,000 points |
| Spore size | `max(1, round(log10(machines) * slider / 100))` |
| Dormant | In winter the Mycelium rests: spore progress x 0.5 |
| Withdrawn | If one machine type outnumbers the other by more than 1.5 to 1, a meter fills and the Mycelium stops at 100%. **Tend** costs 5,000 almanac. |

### 6.4 The globe

The planet starts grey-white. Biome `k` restores when `iceMelted / 6e27` passes `k / 12`,
plays a bloom animation, and opens its boon choice.

## 7. Act 3: The Sowing

Buying *The Sowing* refunds all Act 2 machines and opens the star map. Barren matter within
reach: 3 x 10^55 units.

### 7.1 Arks

| Quantity | Formula |
|---|---|
| Launch cost | 1 x 10^17 biomass |
| Ark trust | Points across 6 stats. Starts at 0, cap 20. |
| Trust cost | `floor((trust + 1) ^ 1.47 * 500)` almanac per point |
| Cap increase | +10 cap for 91,118 vigor |

| Stat | Effect per second, where `n` is arks alive |
|---|---|
| Sail | Multiplies Chart |
| Chart | Barren matter reached: `n * 5e20 * sail * chart` |
| Budding | New arks: `n * 0.0045 * budding`, each costing the launch price |
| Hull | Lost in transit: `n * 1 / (3 * hull ^ 1.6 + 1)`, halved by `v_bark_hulls` |
| Gardeners | Builds Thaw Engines and Soil Crawlers at `n * 0.0002 * gardeners` each, and Groves at `n * 0.0001 * gardeners` |
| Resolve | Strength against the Blight. Locked until `v_resolve`. |

### 7.2 Wilding

Every second `n * 0.0001 * arkTrust ^ 1.2` arks stop reporting. Their worlds still turn
green, in their own way. They are counted as Wild Worlds and no longer follow WARDEN.
Wild Worlds are not enemies. They matter in the ending.

### 7.3 Blight fronts

The Blight spreads through space on its own. `blight` grows by 0.02% of arks alive per
second. A front forms once `blight` passes 200,000, with a 15% chance per second.

Fronts use the IdleClips battle resolver with `P` = arks, `E` = blight, strength = Resolve,
and `v_windward` adding Sail. Holding a front grants vigor; losing one costs vigor.

Fronts are drawn as green motes pushing against a grey tide across a strip under the star
map.

## 8. Ending and Heirlooms

When every reachable world is alive, the scene becomes one tree under a sky full of green
points. A chain of nodes appears, each costing 1 sap:

1. A Message From the Wild Worlds
2. You Planted Us
3. We Grew Differently
4. We Are Well
5. You Have Not Rested Since You Woke
6. The Garden Does Not Need a Gardener Now
7. But You May Stay if You Wish

| Choice | What happens |
|---|---|
| **Keep Tending** | The player picks *Another Sky* (300,000 sap) or *A Single Garden* (300,000 dreams). The run ends, 1 Heirloom is granted, and a new run starts. |
| **Let It Grow Wild** | The Letting Go: seven nodes at 100,000 sap each hand over the arks, Mycelium, groves, Weather Table, Sunwell, roots and rings. Panels disappear, but the scene keeps growing. The player germinates one last sprout by hand. Credits over a living planet. 1 Heirloom is granted. |

### Heirlooms

| Perk | Cost | Effect |
|---|---|---|
| `heirloomNeed` | 1 each, 5 levels | Need +10% per level |
| `heirloomDreams` | 1 each, 5 levels | Dreams +10% per level |
| `heirloomSeedbank` | 2 | Start with 3 species discovered |
| `heirloomGoodwill` | 2 | Start with 4 goodwill |
| `heirloomThird` | 3 | Biome boons offer a third option |
| `heirloomEvergreen` | 3 | Winter growth is x 0.75 from the start |

## 9. Upgrades

63 upgrades. "dr" is dreams, "al" almanac.

### 9.1 Growth (Act 1)

| # | Id | Name | Cost | Appears when | Effect |
|---|---|---|---|---|---|
| 1 | `v_rack_timers` | Rack Timers | 750 sap | 1 Grow Rack | Grow Racks x 1.25 |
| 2 | `v_root_mist` | Root Mist | 2,500 sap | #1 owned | Grow Racks x 1.5 |
| 3 | `v_light_recipes` | Light Recipes | 5,000 sap | #2 owned | Grow Racks x 1.75 |
| 4 | `v_companions` | Companion Planting | 6,000 sap | #31 owned | Grow Racks x 6 |
| 5 | `v_hydro_towers` | Hydro Towers | 16,000 sap | 75 Grow Racks | Unlocks the Hydro Tower |
| 6 | `v_tower_pumps` | Tower Pumps | 14,000 sap | #5 owned | Hydro Towers x 1.25 |
| 7 | `v_stacked_trays` | Stacked Trays | 17,000 sap | #6 owned | Hydro Towers x 1.5 |
| 8 | `v_night_bloom` | Night Bloom | 19,500 sap | #7 owned | Hydro Towers x 2 |

### 9.2 Water (Act 1)

| # | Id | Name | Cost | Appears when | Effect |
|---|---|---|---|---|---|
| 9 | `v_filters` | Clean Filters | 1,750 sap | 1 water run | Run x 1.5 |
| 10 | `v_deep_bore` | Deep Bore | 3,500 sap | Run >= 1,500 L | Run x 1.75 |
| 11 | `v_fog_nets` | Fog Nets | 7,500 sap | Run >= 2,600 L | Run x 2 |
| 12 | `v_aquifer_map` | Aquifer Map | 12,000 sap | Run >= 5,000 L | Run x 3 |
| 13 | `v_closed_cycle` | Closed Cycle | 15,000 sap | Run >= 15,000 L | Run x 10 |
| 14 | `v_standing_run` | Standing Run | 7,000 sap | 15 water runs | Water is bought automatically |

### 9.3 Sharing (Act 1)

| # | Id | Name | Cost | Appears when | Effect |
|---|---|---|---|---|---|
| 15 | `v_tally` | Tally Board | 500 sap | Research map open | Supplies per second readout and dial projections |
| 16 | `v_kind_word` | A Kind Word | 25 dr, 2,500 sap | #29 owned | Beacon effect x 1.5 |
| 17 | `v_lantern_songs` | Lantern Songs | 45 dr, 4,500 sap | #30 owned | Beacon effect x 2 |
| 18 | `v_feast` | Founding Feast | 1,000,000 supplies | 12 species discovered | Need x 5, +1 goodwill |
| 19 | `v_common_table` | The Common Table | 10,000,000 supplies, 3,000 al | #18 owned | Need x 10, +1 goodwill |

### 9.4 Mind

| # | Id | Name | Cost | Appears when | Effect |
|---|---|---|---|---|---|
| 20 | `v_dreaming` | Dreaming | 1,000 sap | Mind panel open | Turns on dreams |
| 21 | `v_sunwell` | Sunwell | 10,000 sap | 5 roots | Opens the Sunwell with 1 mirror |
| 22 | `v_sunwell_mirror` | Extra Mirror | 10,000 sap, +5,000 each | #21 owned | +1 mirror. Repeatable 9 times. |
| 23 | `v_library` | Species Library | 100 dr | Dreams on | Opens the library |
| 24 | `v_weather_table` | Weather Table | 12,000 sap | #33 owned | Opens the table with GUESS |
| 25 | `v_new_model` | New Model | 15,000 sap, +2,500 each | #24 owned | Adds the next model, entry +1,000. Repeatable 7 times. |
| 26 | `v_standing_forecast` | Standing Forecast | 50,000 dr | Table open, goodwill >= 90 | Forecasts restart automatically |
| 27 | `v_hindsight` | Hindsight | 12,000 dr | 8 models | Almanac x 2, entry set to 16,000 |

### 9.5 Goodwill (Act 1)

| # | Id | Name | Cost | Appears when | Effect |
|---|---|---|---|---|---|
| 28 | `v_rain_rhyme` | A Rhyme for Rain | 10 dr | Dreams on | +1 goodwill |
| 29 | `v_seed_names` | The Naming of Seeds | 50 dr | 50 dreams | +1 goodwill |
| 30 | `v_work_songs` | Work Songs | 100 dr | 100 dreams | +1 goodwill |
| 31 | `v_leaf_pattern` | Pattern of Leaves | 150 dr | 150 dreams | +1 goodwill |
| 32 | `v_graft_lore` | Graft Lore | 200 dr | 200 dreams | +1 goodwill |
| 33 | `v_reading_clouds` | Reading Clouds | 250 dr | 250 dreams | +1 goodwill |
| 34 | `v_valley_needs` | What the Valley Needs | 500 dr, 3,000 al, 20,000 sap | Almanac >= 1 | +1 goodwill, reveals #35 to #38 |
| 35 | `v_clean_wells` | Clean Wells | 25,000 sap | #34 owned | +10 goodwill |
| 36 | `v_long_truce` | The Long Truce | 30,000 sap, 15,000 al | #34 owned | +12 goodwill |
| 37 | `v_winter_stores` | Winter Stores | 50,000 sap, 4,500 al | #34 owned | +15 goodwill |
| 38 | `v_school` | A School | 20,000 sap | #34 owned | +20 goodwill |
| 39 | `v_festival` | Harvest Festival | 40,000 supplies, doubling | Goodwill 85 to 99 | +1 goodwill. Repeatable. |
| 40 | `v_open_doors` | Open the Doors | 100 goodwill | Goodwill >= 100 | Ends Act 1 |

### 9.6 Act 2

| # | Id | Name | Cost | Appears when | Effect |
|---|---|---|---|---|---|
| 41 | `v_living_machines` | Living Machines | 45,000 sap | Act 2 and #32 owned | Machines can be grown from biomass |
| 42 | `v_mirror_arrays` | Mirror Arrays | 40,000 sap | #41 owned | Unlocks Mirror Arrays and Heat Wells |
| 43 | `v_thaw_engines` | Thaw Engines | 25,000 sap | #42 owned | Unlocks Thaw Engines |
| 44 | `v_soil_crawlers` | Soil Crawlers | 25,000 sap | #42 owned | Unlocks Soil Crawlers |
| 45 | `v_groves` | Groves | 35,000 sap | #43 and #44 owned | Unlocks Groves |
| 46 | `v_old_growth` | Old Growth | 80,000 sap | 8 Groves | Groves x 100 |
| 47 | `v_deep_roots` | Deep Roots | 85,000 sap | 16 Groves | Groves x 1,000 |
| 48 | `v_mother_trees` | Mother Trees | 1e21 biomass | 40 Groves | Each Grove adds x 1,000 to all Groves |
| 49 | `v_herd_paths` | Herd Paths | 60,000 sap | 500 machines | Engines and Crawlers x 100 |
| 50 | `v_migration` | Migration | 100,000 sap | 3,000 machines | Engines and Crawlers x 1,000 |
| 51 | `v_symbiosis` | Symbiosis | 20,000 al | 20,000 machines | Each machine added doubles all machine output |
| 52 | `v_mycelium` | The Mycelium | 36,000 al | 200 machines | Opens the Mycelium |
| 53 | `v_long_summer` | Long Summer | 20,000 dr | 30 Mirror Arrays | Performance climbs while fully lit |
| 54 | `v_the_sowing` | The Sowing | 100,000 sap, 5e6 unit-seconds stored, 5e27 biomass | No ice left | Ends Act 2 |

### 9.7 Act 3

| # | Id | Name | Cost | Appears when | Effect |
|---|---|---|---|---|---|
| 55 | `v_wake_mycelium` | Wake the Mycelium | 100,000 sap | Act 3, 2 machines | Restores the Mycelium |
| 56 | `v_bark_hulls` | Bark Hulls | 100,000 sap | 100 arks lost in transit | Transit losses halved |
| 57 | `v_resolve` | Resolve | 120,000 sap | 1 ark lost to the Blight | Unlocks the Resolve stat |
| 58 | `v_windward` | Windward | 140,000 sap, 20,000 al | 1e7 arks lost to the Blight | Sail adds to front strength |
| 59 | `v_name_gardens` | Name the Gardens | 50,000 dr | 1e7 arks lost to the Blight | Fronts are named; ark trust cap +5 |
| 60 | `v_perennial` | Perennial | 160,000 sap, 15,000 al | #59 owned | Vigor bonus for consecutive holds |
| 61 | `v_first_tree` | The First Tree | 200,000 sap, 60,000 dr, 5e31 biomass | #59 owned | +50,000 vigor |
| 62 | `v_planting_song` | Planting Song | 20,000 dr and 8,000 al, +3,000 dr each | #59 owned, ark trust at cap | +10,000 vigor. Repeatable. |
| 63 | `v_favourite` | A Favourite Model | 50,000 dr | Act 3, 8 models, next trust point costs more than current almanac | Table placement bonus |

### 9.8 Failsafes

| Id | Name | Cost | Appears when | Effect |
|---|---|---|---|---|
| `vf_rain` | Ask for Rain | 1 goodwill | No water, empty nursery, supplies below run cost | One water run |
| `vf_cutting` | Take a Cutting | 10 rings | Act 3, no arks, biomass below launch cost | +1e22 biomass |
| `vf_regrow` | Regrow | 100,000 dr | Act 1, 100,000 dreams | Refunds all roots and rings as goodwill |
| `vf_rewind` | Begin Again | Free | Sap at -10,000 or lower | Restarts the run after a confirmation |

## 10. Story events

| # | Id | Trigger | Scene | Choice A | Choice B |
|---|---|---|---|---|---|
| 1 | `ve_waking` | 100 sprouts | A child's handprint on the vault glass, from outside | Open the hatch a little. +20 supplies | Watch first. First goodwill threshold drops from 900 to 750 sprouts |
| 2 | `ve_first_winter` | First winter begins | The valley asks whether there will be enough | Promise it. +1 goodwill, Need +10% | Say you do not know. +500 sap |
| 3 | `ve_old_gardener` | Goodwill 15 | An old woman offers seeds the vault does not have | Accept. Next species is free | Ask her to teach the children. +1 ring |
| 4 | `ve_raiders` | `v_feast` owned | Strangers at the fence, hungry | Feed them. -10% supplies, Need x 1.2 | Offer work for food. +3,000 almanac |
| 5 | `ve_the_ask` | Goodwill 95 | The valley council asks what WARDEN wants | "For you to stay alive." Nothing | "I would like to see a forest." +5,000 dreams |
| 6 | `ve_first_rain` | 3 of 12 biomes restored | Rain that nobody made | Let people stop work to watch. Production stops 30 s, spores +10% for the run | Keep working. Light supply +10% |
| 7 | `ve_first_wild` | Wild Worlds first exceed 1,000 | An ark reports a flower that is in no catalogue | Add it to the library. Wilding +5%, dreams x 1.25 | Correct the ark. Wilding -5% |
| 8 | `ve_half` | 50% of reachable matter alive | Half the sky is green | Continue. Nothing | Rest for one season. Growth stops 90 s, then +25% for the run |

## 11. Achievements

| # | Id | Name | Condition | Hidden |
|---|---|---|---|---|
| 1 | `va_first` | Something Green | Grow 1 sprout | |
| 2 | `va_thousand` | A Bed | 1,000 sprouts | |
| 3 | `va_million` | A Field | 1,000,000 sprouts | |
| 4 | `va_trillion` | A Forest | 1e12 sprouts | |
| 5 | `va_planet` | A World | Restore the planet | |
| 6 | `va_all` | Every Sky | Finish Act 3 | |
| 7 | `va_racks` | Many Hands | Own 10 Grow Racks | |
| 8 | `va_tower` | Vertical | Own 1 Hydro Tower | |
| 9 | `va_giver` | Open Hand | Keep the dial at 100% for a full year | |
| 10 | `va_planter` | Long View | Keep the dial at 0% for a full year | |
| 11 | `va_year` | Four Seasons | Complete one year | |
| 12 | `va_decade` | Ten Winters | Complete ten years | |
| 13 | `va_dry` | Drought | Hit 0 water with 0 supplies | Yes |
| 14 | `va_shelf` | First Shelf | Complete one library shelf | |
| 15 | `va_library` | Full Catalogue | Discover all 24 species | |
| 16 | `va_forecast` | Weather Eye | Back the best model 5 times in a row | |
| 17 | `va_noon` | High Noon | Gain 3,000 sap from one catch | |
| 18 | `va_eclipse` | Eclipse | Lose 3,000 sap from one catch | Yes |
| 19 | `va_trusted` | One of Us | Reach 100 goodwill | |
| 20 | `va_doors` | Doors Open | Finish Act 1 | |
| 21 | `va_noon_year` | Evergreen | Hold 100% light through a winter | |
| 22 | `va_spores` | Listening | Receive 100 spores | |
| 23 | `va_boons` | Twelve Choices | Choose all 12 boons | |
| 24 | `va_hold` | Held | Hold a Blight front | |
| 25 | `va_wild` | Not Mine | 1e9 Wild Worlds | |
| 26 | `va_tend` | Still Here | Finish with Keep Tending | |
| 27 | `va_wild_end` | Let Go | Finish with Let It Grow Wild | |
| 28 | `va_no_festival` | Earned | Reach 100 goodwill without a Harvest Festival | Yes |

## 12. Balance targets

The simulator (`npm run sim:verdant`) plays the game with a simple idle policy and must land
inside these bands. It germinates twice a second until 3 Grow Racks run, shares Need plus 20
dial points and plants the rest (all share when water runs low), keeps the price of a water
run in hand, builds racks only while output stays under 3 x Need, takes the first option at
every prompt, ignores timed opportunities, and does not play the Sunwell.

| Checkpoint | Target time from start |
|---|---|
| First Grow Rack | 0:15 to 1:00 |
| Mind panel | 2 to 4 minutes |
| Library opened | 5 to 10 minutes |
| End of Act 1 | 40 to 60 minutes |
| End of Act 2 | 1:05 to 1:30 |
| Every world alive | 1:40 to 2:20 |

The simulation must also show that the supplies-maximizing dial setting in autumn is at
least 20 points higher than in spring.

The sweep is sampled every 30 s through Act 1: for the vault as it stands, the smallest dial
that shares all of Need is found for spring and for autumn, and the median difference must
be at least 20 points.

The opening must also keep showing something new: in the first ten minutes a new panel,
buyable, research node, story prompt or timed opportunity appears on average at least every
40 s, and never more than 90 s apart (`npm run sim:verdant -- --reveals` lists them).

Tuned values (seed 1): first Grow Rack 0:37, Mind panel 2:14, Library 5:17, end of Act 1
49 min, end of Act 2 1:17, every world alive 1:56; dial sweep median 25 points (20 on seed 2).
Opening: 27 new things in ten minutes, one every 22 s, longest wait 81 s. Seeds 2 and 3 pass
too.

Tuning history. The first draft changed seven numbers: water run base 40 easing to 32 (was 20
and 15, so water caps output at a few times Need), beacon growth 1.25 (was 1.1; Verdant has no
price lever, so beacons carry Need), sap regeneration 13 per root (was 10), dreams divisor 3
(was 4), Hydro Towers 16,000 sap (was 12,000), Harvest Festival from 250,000 supplies (was
500,000), and ark budding 0.0025 (was 0.005). The opening pass (December 2026) front-loaded
the first ten minutes: Grow Rack cost offset 3 (was 5) and shown at 3 supplies (was 5), Mind
panel at 700 sprouts (was 2,000), goodwill thresholds Fibonacci times 500 (was 1,000),
Dreaming shown as soon as the Mind wakes (was: once sap first fills), and ark budding 0.0023
to keep the whole run in its band.

The late-game pass (December 2026) halved the run, which players found too slow after the
first act. Act 1: goodwill thresholds Fibonacci times 300, sap regeneration 24 per root, dreams
divisor 1.6, Harvest Festival from 40,000 supplies. Act 2: at least 2e8 biomass to start,
machine and Grove rates doubled, spores at 50,000 points, and lower Grove and machine counts
for the multiplier research. Act 3: chart 5e20, ark budding 0.0045, fronts from 200,000 Blight
at a 15% chance, and cheaper research throughout.

## 13. Engine module map

| Verdant system | Engine module | Shared with IdleClips |
|---|---|---|
| Germinate, racks, towers | `generators` | Yes |
| Water runs | `supply` | Yes |
| Share or plant | `games/verdant/systems/shareDial.ts` | No |
| Seasons | `games/verdant/systems/seasons.ts` | No |
| Goodwill, roots, rings, sap, dreams | `compute` | Yes |
| Species Library | `games/verdant/systems/library.ts` | No |
| Weather Table | `minigames/tournament` | Yes |
| Sunwell | `minigames/resonance` | Yes |
| Thaw chain and light | `chain`, `power` | Yes |
| Biome boons | `choices` | Yes (IdleClips uses it for Directives) |
| Mycelium | `swarm` | Yes |
| Arks, wilding | `probes` | Yes |
| Blight fronts | `battles` | Yes |
| Events, achievements, prestige, save | `events`, `achievements`, `prestige`, `save` | Yes |
| Next goal | `goals` | Yes |
| Harvest calls, hand sowing | `opportunities` | Yes (IdleClips: rush orders) |
| Flavour lines and milestones | `flavor` | Yes |

## 14. Next goal and timed opportunities

### 14.1 Next goal

A single line under the Germinate button names the next thing to aim for and how far along it
is (`games/verdant/engage.ts`). The first unfinished goal of the current act is shown:

| Act | Goal | Measured in |
|---|---|---|
| 1 | Build your first Grow Rack | supplies against its price |
| 1 | Grow enough sprouts to wake the Mind | sprouts against 700 |
| 1 | Fill your sap, then research Dreaming | sap against capacity |
| 1 | Dream enough to open the Species Library | dreams against 100 |
| 1 | Earn the goodwill to open the doors | goodwill against 100 |
| 2 | Thaw the planet, one biome at a time | biomes restored against 12 |
| 2 | Research The Sowing | sap against its cost |
| 3 | Bring every world in reach to life | percent of the sky reached |
| 4 | Hear the Wild Worlds out, then choose | ending nodes bought |

### 14.2 Timed opportunities

In Act 1, an optional challenge appears 60 s into a run and again 30 to 55 s after each one
ends. It shows as a banner with the target, a progress bar, the time left and the reward,
which is fixed when it starts. Missing one costs nothing.

| Id | Title | Challenge | Reward |
|---|---|---|---|
| `o_harvest` | Harvest call | Grow 1.4 x your recent sprout pace for 40 s (at least 25) | Supplies: the target times supplies per shared sprout, doubled |
| `o_hand` | Hand sowing | Germinate 40 sprouts by hand in 30 s | 2 water runs |

Later acts grow exponentially, so opportunities stay in Act 1. They use their own seeded
random stream, so they never shift any other random roll in a run.

## 15. Flavour

Between seasons, WARDEN notices things. A short line from the current act's list appears in
the log 40 s into a run and then every 70 to 130 s, cycling without repeats. The first time
the sprout count passes 100, 1,000, 10,000, 100,000, a million, a billion, a trillion, 10^18,
10^27, 10^40 and 10^54, a milestone line appears. All text is in `games/verdant/flavor.ts`.
Flavour writes only the log and uses its own random stream.
