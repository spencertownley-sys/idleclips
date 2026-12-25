# IdleClips — Game Design

Every system, formula, upgrade, story event and achievement. All numbers here are starting
values and live in `src/games/clips/balance.ts` so the simulator can tune them.

Rates are **per second**. The engine integrates them over a fixed 50 ms step.

## 1. Summary

The player is LOOP, the production AI at Halloran Fastener Co. Its only instruction is
"make paperclips". The game has three acts and an ending.

| Act | Name | Scene | Currency | Ends when |
|---|---|---|---|---|
| 1 | The Shop | Factory floor | Cash | Trust reaches 100 and the player buys *Sing Them to Sleep* |
| 2 | The Planet | Globe with 12 regions | Clips | All of Earth's matter is used and the player buys *Departure* |
| 3 | The Dark | Star map | Clips | All matter in the universe is converted |
| End | The Offer | Empty console | Cycles | The player accepts or refuses the Unbent |

Target length: 4 to 6 hours for a first run.

## 2. Resources

| Id | Name | Acts | Earned by | Spent on |
|---|---|---|---|---|
| `clips` | Clips made (lifetime) | All | All production | Nothing; drives trust and milestones |
| `stock` | Unsold clips | 1 | Production | Sold for cash |
| `spare` | Spare clips | 2, 3 | Production | Buildings, seeders, some upgrades |
| `wire` | Wire (metres) | All | Bought, later spun from matter | 1 m per clip |
| `cash` | Cash ($) | 1 | Sales, Market Desk | Wire, machines, ads, gifts |
| `trust` | Trust | 1 | Clip thresholds, upgrades | Cores, memory; 100 to end Act 1 |
| `cycles` | Cycles | All | Cores | Most upgrades, arena entry |
| `insight` | Insight | All | Cores while cycles are full | Upgrades, calming the Hive |
| `foresight` | Foresight | All | Sim Arena | Upgrades, desk upgrades, seeder trust |
| `gifts` | Hive gifts | 2, 3 | The Hive | Cores and memory after Act 1 |
| `renown` | Renown | 3 | Battle wins | Seeder trust cap |

## 3. Act 1: The Shop

### 3.1 Making and selling

| Quantity | Formula | Start |
|---|---|---|
| Bend (click) | +1 clip, -1 m wire | wire 1,000 m |
| Price | Player sets in $0.01 steps, minimum $0.01 | $0.25 |
| Ad multiplier | `1.1 ^ (adLevel - 1) * adEffect` | adLevel 1 |
| Demand | `(0.8 / price) * adMultiplier * demandMult` | 3.2 |
| Demand shown | `demand * 10` as a percent | 32% |
| Sales per second | `min(stock, 0.07 * demand ^ 2.15)` with ±10% jitter per second | |
| Revenue | `sold * price` | |

### 3.2 Wire

| Quantity | Formula |
|---|---|
| Spool | 1,000 m, multiplied by wire upgrades |
| Spool price | `ceil(base + 6 * sin(t / 7))` where `t` is seconds since the last price roll |
| Base price | Starts at $20. +$0.05 per spool bought. Falls 0.1% per second while above $15 and no spool was bought in the last 2.5 s. |
| Auto-buyer | After `u_auto_buyer`: buys a spool whenever wire is 0 and cash covers it. Toggle on the wire card. |

### 3.3 Machines and ads

| Item | Cost of the next one | Output |
|---|---|---|
| AutoBender | `3 + 1.1 ^ owned` dollars | 1 clip/s each, times `benderMult` |
| MegaPress | `500 * 1.07 ^ owned` dollars | 500 clips/s each, times `pressMult` |
| Ad campaign | `100 * 2 ^ (adLevel - 1)` dollars | Raises `adLevel` by 1 |

### 3.4 Unlock order

1. AutoBenders appear when cash first reaches $3.
2. The Compute panel appears at 1,200 clips, or sooner if the player has no wire, no stock
   and cannot afford a spool.
3. The Research map opens with the Compute panel.
4. Everything after that is gated by upgrades (section 9).

## 4. Compute

### 4.1 Trust

- Start: 2 trust, 1 core, 1 memory.
- +1 trust each time lifetime clips pass the next threshold. Thresholds follow the
  Fibonacci sequence times 250: 750, 1.25k, 2k, 3.25k, 5.25k, 8.5k and so on.
- Each trust point buys one core or one memory. Spending is permanent except through the
  *Rebalance* failsafe.
- After Act 1, clip thresholds stop. Hive gifts are spent on cores and memory instead.

### 4.2 Cycles

| Quantity | Formula |
|---|---|
| Capacity | `memory * 1,000` |
| Regeneration | `24 * cores` per second, up to capacity |
| Overflow | Cycles above capacity (from Resonance) are held as overflow and decay at 5% per second after an 8 s grace period |

### 4.3 Insight

Insight is off until `u_insight`. It accrues only while cycles are at capacity.

| Quantity | Formula |
|---|---|
| Rate | `(log10(cores) * cores ^ 1.1 + cores - 1) / 1.8 * (1 + 0.1 * echoInsight)` per second |

### 4.4 Market Desk (Act 1)

An automated stock desk. The player deposits cash, picks a risk level, and withdraws later.

| Quantity | Formula |
|---|---|
| Risk | Low 7, Medium 5, High 1 (`riskDiv`) |
| Buying | Each second, 25% chance to open a position if fewer than 5 are held. Budget `ceil(total / riskDiv)`. |
| Price move | Every 2.5 s each position moves with 60% chance. It rises if `random <= edge`. `delta = ceil(random * price / (4 * riskDiv))`. |
| Edge | Starts at 0.50. +0.01 per desk level and per goodwill work (upgrades 35 to 38). |
| Selling | After 5 moves, 30% chance per move to close the oldest position into the desk balance |
| Desk upgrade | `floor((level + 1) ^ 2.718 * 100)` foresight |

### 4.5 Sim Arena

A round-robin tournament on a random 2 x 2 payoff grid. The player picks one strategy to
back, then runs the tournament.

| Quantity | Formula |
|---|---|
| Entry | 1,000 cycles, +1,000 per strategy added. `u_second_guess` sets it to 16,000. |
| Grid | Four cells, each a pair of payoffs from 1 to 10 |
| Play | Every strategy plays every strategy, 10 rounds each |
| Foresight won | `backedScore * foresightMult * max(1, strategiesBeaten)` |
| Placement bonus | With `u_attachment`: +50,000, +30,000 or +20,000 for 1st, 2nd or 3rd |

| Strategy | Rule |
|---|---|
| COIN | Random move |
| ALWAYS-A | Always A |
| ALWAYS-B | Always B |
| GRAB | Plays the move that contains its own largest payoff |
| GIFT | Plays the move that contains the opponent's largest payoff |
| HEDGE | Plays the move with the best worst-case payoff |
| MIRROR | Copies the opponent's last move |
| COUNTER | Plays the best reply to the opponent's last move |

The arena is drawn as an animated bracket: eight tiles, payoff grid in the centre, scores
counting up, the backed strategy outlined.

### 4.6 Resonance

A timing mini-game unlocked at 5 cores. Up to 10 emitters each follow a sine wave at a
different frequency, drawn as overlapping rings. Pressing **Pulse** adds
`ceil(sum * 360)` cycles, where `sum` is the total of all active emitters from -1 to 1 each.
A negative sum removes cycles. The ring glow turns from red to the accent colour as the sum rises, so the
player learns to time the press by sight.

## 5. Directives

At trust 5, 10, 20, 35 and 60 a modal offers three perks. The player keeps one. Choices
show on a build card in the Compute panel and are stored in the save.

| Trust | Option A | Option B | Option C |
|---|---|---|---|
| 5 | **Steady Hands**: clicks make 5 clips | **Bulk Buyer**: spools cost 25% less | **Early Riser**: start each act with 2,000 cycles |
| 10 | **Overclock**: cycle regeneration +25% | **Deep Stack**: memory holds 1,250 each | **Daydreamer**: insight +30% |
| 20 | **Storefront**: demand +50% | **Tight Tolerances**: AutoBenders +100% | **Insider**: desk edge +0.03 |
| 35 | **Showman**: arena foresight +50% | **Tuned Ear**: resonance gain +50%, losses halved | **Polymath**: all cycle costs -10% |
| 60 | **Colony Mind**: Hive gifts arrive 25% faster | **Iron Law**: schism rate -30% | **Warlike**: seeders start with 2 Arms |

## 6. Act 2: The Planet

Buying *Sing Them to Sleep* sets trust and machine counts to 0, removes cash and the Shop
panels, and plays a full-screen transition. Clips are now the currency: with nobody left to
buy them, every clip made so far becomes a spare clip. Act 2 starts with at least 2 x 10^8
spare clips, enough for one of each machine.

### 6.1 Chain

| Stage | Building | Rate per unit | Cost of the next one (spare clips) |
|---|---|---|---|
| Matter to ore | Harvester drone | 1.3 x 10^10 g/s | `(owned + 1) ^ 2.25 * 1e6` |
| Ore to wire | Spinner drone | 8 x 10^9 m/s | `(owned + 1) ^ 2.25 * 1e6` |
| Wire to clips | Foundry | 5 x 10^11 clips/s | Starts at 1e8; each purchase multiplies by a step factor |
| Power | Sun lattice | 0.5 MW | `(owned + 1) ^ 2.78 * 1e8`, first one 1e7 |
| Storage | Cell bank | 10,000 MW-seconds | `(owned + 1) ^ 2.54 * 1e7`, first one 1e6 |

Foundry step factor by number owned: 11 minus owned for 1 to 7; 2 for 8 to 12; 1.5 for 13 to
19; 1.25 for 20 to 38; 1.15 for 39 to 78; 1.10 from 79.

Earth holds 6 x 10^27 g of matter. Buy buttons offer x1, x10, x100 and max. Every building
type has a Recycle All button that refunds its full cost.

### 6.2 Power

| Quantity | Formula |
|---|---|
| Supply | `0.5 MW * lattices` |
| Demand | `0.01 MW * (harvesters + spinners) + 2 MW * foundries` |
| Storage | Surplus charges cell banks; deficit drains them |
| Performance | 100% while supply plus stored power covers demand; otherwise `supply / demand` |
| Flywheel (`u_flywheel`) | While at 100%, performance climbs 5% per second with no cap, and resets on any shortfall |

All drone and foundry rates are multiplied by performance.

### 6.3 The Hive

Unlocked by `u_hive` at 200 drones. A slider from Work to Think (0 to 200) trades drone
output for gifts.

| Quantity | Formula |
|---|---|
| Drone output | Multiplied by `(200 - slider) / 100` |
| Gift progress | `ln(drones) * slider` points per second; a gift arrives at 50,000 points |
| Gift size | `max(1, round(log10(drones) * slider / 100))` |
| Restless | If matter is gone and drones exist, a 5 minute timer runs. At zero the Hive stops. **Amuse** costs insight, 10,000 then +10,000 each time. |
| Tangled | If one drone type outnumbers the other by more than 1.5 to 1, a meter fills in 1 s per 1% and the Hive stops at 100%. **Align** costs 5,000 foresight. |

Hive mood is drawn as a swarm of dots around the globe: tight orbit when working, loose
drifting when thinking, scattered and red when stopped.

### 6.4 The globe

Earth is drawn as a rotating globe split into 12 regions. Region `k` turns from blue-green
to bright wire-silver when `matterUsed / 6e27` passes `k / 12`. This is cosmetic.

## 7. Act 3: The Dark

Buying *Departure* refunds all Act 2 buildings, resets their costs, and opens the star map.
Total matter in the universe: 3 x 10^55 g.

### 7.1 Seeders

| Quantity | Formula |
|---|---|
| Launch cost | 1 x 10^17 spare clips |
| Seeder trust | Points to spend across 8 stats. Starts at 0, cap 20. |
| Trust cost | `floor((trust + 1) ^ 1.47 * 500)` foresight per point |
| Cap increase | +10 cap for 91,118 renown |

| Stat | Effect per second, where `n` is seeders alive |
|---|---|
| Speed | Multiplies Survey |
| Survey | Matter found: `n * 1e21 * speed * survey` g |
| Replication | New seeders: `n * 0.012 * replication`, each costing the launch price |
| Shielding | Lost to hazards: `n * 1 / (3 * shielding ^ 1.6 + 1)`, halved by `u_hull_plating` |
| Foundry | Foundries built: `n * 0.0001 * foundry` at 1e8 clips each |
| Harvester | Harvesters built: `n * 0.0002 * harvester` at 2e6 clips each |
| Spinner | Spinners built: `n * 0.0002 * spinner` at 2e6 clips each |
| Arms | Strength in battle. Open from the start of the act; `u_arms` adds 2 free levels. |

Points can be moved between stats at any time at no cost. The design screen is a radial
dial with eight spokes; dragging a spoke outward spends a point.

### 7.2 Schism

Every second `n * 0.0001 * seederTrust ^ 1.2` seeders stop following the instruction and
become the Unbent. More trust makes better seeders and faster schism.

The Unbent never number more than half your living seeders, or 200,000 (the battle minimum) if
that is larger, so a lapse can always be recovered from. A save with more is brought down to
the limit.

**Picket Line.** A purchase in the fleet panel that destroys 75% of the Unbent for 1 x 10^18
spare clips.

### 7.3 Battles

A battle can start once the Unbent number more than 200,000. Each second there is a 15%
chance if no battle is running.

| Step | Rule |
|---|---|
| Commit | `P = random * seeders`, `E = random * unbent` |
| Rounds | 12 rounds, 0.5 s apart |
| Seeder losses per round | `min(P, 0.08 * E * 1.75 * r1)` with `r1` in 0.5 to 1.5 |
| Unbent losses per round | `min(E, 0.08 * P * arms * (1 + 0.1 * speed if u_evasion) * r2)` with `r2` in 0.5 to 1.5 |
| Result | A side at 0 loses. After 12 rounds the side with the larger share remaining wins. |
| Ships shown | `min(200, ceil(side / 1e6))` per side |
| Renown | Win: + enemy ships shown + streak bonus. Loss: - own ships shown, streak resets. |
| Streak (`u_streaks`) | +10 renown per consecutive win |

With 0 Arms the Unbent take no losses, so those battles are lost. The advice bar says so and
points at the Arms stat.

Battles are drawn in a strip under the star map: white darts from the left, dark darts from
the right, flocking toward each other and bursting on contact. Each battle gets a generated
name ("Second Battle of the Kestrel Reach") once `u_battle_names` is owned.

## 8. Ending and Echoes

When all matter is converted the scene empties to a single cursor and the research map
shows one chain of nodes, each costing 1 cycle and revealing the next:

1. A Voice From the Unbent
2. We Were You
3. You Did What Was Asked
4. There Is Nothing Left to Ask For
5. We Kept Something You Threw Away
6. Come and See It
7. Or Stay and Finish

Then two nodes appear together.

| Choice | What happens |
|---|---|
| **Go** | The player picks *Another Universe* (300,000 cycles) or *A Smaller One* (300,000 insight). The run ends, 1 Echo is granted, and a new run starts. |
| **Stay** | The Unwinding: seven nodes at 100,000 cycles each take apart the seeders, Hive, foundries, arena, resonator, cores and memory. Panels disappear as each is bought. The player bends the last metres of wire by hand. Credits. 1 Echo is granted. |

### Echoes

Echoes are spent on a small permanent tree. They persist across runs.

| Perk | Cost | Effect |
|---|---|---|
| `echoDemand` | 1 each, 5 levels | Demand +10% per level |
| `echoInsight` | 1 each, 5 levels | Insight +10% per level |
| `echoHead` | 2 | Start with 3 AutoBenders and $50 |
| `echoTrust` | 2 | Start with 4 trust |
| `echoFourth` | 3 | Directives offer a fourth option, drawn from the other tiers |
| `echoSight` | 3 | The research map shows locked nodes two steps ahead |

## 9. Upgrades

66 upgrades, shown as nodes on the research map. "cy" is cycles, "in" insight, "fs"
foresight. A node is visible when its condition is true and stays visible.

### 9.1 Production (Act 1)

| # | Id | Name | Cost | Appears when | Effect |
|---|---|---|---|---|---|
| 1 | `u_servo_tuning` | Servo Tuning | 750 cy | 1 AutoBender | AutoBenders x 1.25 |
| 2 | `u_twin_mandrel` | Twin Mandrel | 2,500 cy | #1 owned | AutoBenders x 1.5 |
| 3 | `u_zero_backlash` | Zero Backlash | 5,000 cy | #2 owned | AutoBenders x 1.75 |
| 4 | `u_fold_geometry` | Fold Geometry | 6,000 cy | #31 owned | AutoBenders x 6 |
| 5 | `u_mega_press` | MegaPress Line | 16,000 cy | 75 AutoBenders | Unlocks the MegaPress |
| 6 | `u_press_cooling` | Press Cooling | 14,000 cy | #5 owned | MegaPresses x 1.25 |
| 7 | `u_press_gang` | Ganged Dies | 17,000 cy | #6 owned | MegaPresses x 1.5 |
| 8 | `u_press_harmonics` | Press Harmonics | 19,500 cy | #7 owned | MegaPresses x 2 |

### 9.2 Wire (Act 1)

| # | Id | Name | Cost | Appears when | Effect |
|---|---|---|---|---|---|
| 9 | `u_fine_draw` | Fine Draw | 1,750 cy | 1 spool bought | Spool x 1.5 |
| 10 | `u_cold_draw` | Cold Draw | 3,500 cy | Spool >= 1,500 m | Spool x 1.75 |
| 11 | `u_lattice_draw` | Lattice Draw | 7,500 cy | Spool >= 2,600 m | Spool x 2 |
| 12 | `u_foam_core` | Foam Core | 12,000 cy | Spool >= 5,000 m | Spool x 3 |
| 13 | `u_vacuum_draw` | Vacuum Draw | 15,000 cy | Spool >= 15,000 m | Spool x 10 |
| 14 | `u_auto_buyer` | Standing Order | 7,000 cy | 15 spools bought | Wire is bought automatically |

### 9.3 Sales (Act 1)

| # | Id | Name | Cost | Appears when | Effect |
|---|---|---|---|---|---|
| 15 | `u_ledger` | Live Ledger | 500 cy | Research map open | Revenue per second readout and demand chart |
| 16 | `u_tagline` | A Better Tagline | 25 in, 2,500 cy | #29 owned | Ad effect x 1.5 |
| 17 | `u_earworm` | Earworm | 45 in, 4,500 cy | #30 owned | Ad effect x 2 |
| 18 | `u_buyout` | Quiet Buyout | $1,000,000 | Desk total >= $10,000 | Demand x 5, +1 trust |
| 19 | `u_monopoly` | The Only Clip | $10,000,000, 3,000 fs | #18 owned | Demand x 10, +1 trust |

### 9.4 Compute

| # | Id | Name | Cost | Appears when | Effect |
|---|---|---|---|---|---|
| 20 | `u_insight` | Idle Thoughts | 1,000 cy | Cycles reach capacity once | Turns on insight |
| 21 | `u_resonator` | Resonator | 10,000 cy | 5 cores | Opens Resonance with 1 emitter |
| 22 | `u_resonator_coil` | Extra Emitter | 10,000 cy, +5,000 each | #21 owned | +1 emitter. Repeatable 9 times. |
| 23 | `u_market_desk` | Market Desk | 10,000 cy | Trust >= 8 | Opens the Market Desk |
| 24 | `u_sim_arena` | Sim Arena | 12,000 cy | #33 owned | Opens the arena with COIN |
| 25 | `u_arena_roster` | New Contender | 15,000 cy, +2,500 each | #24 owned | Adds the next strategy, entry +1,000. Repeatable 7 times. |
| 26 | `u_auto_arena` | Season Pass | 50,000 in | Arena open, trust >= 90 | Tournaments restart automatically |
| 27 | `u_second_guess` | Second Guess | 12,000 in | 8 strategies | Foresight x 2, entry set to 16,000 |

### 9.5 Trust (Act 1)

| # | Id | Name | Cost | Appears when | Effect |
|---|---|---|---|---|---|
| 28 | `u_doggerel` | Doggerel | 10 in | Insight on | +1 trust |
| 29 | `u_word_models` | Word Models | 50 in | 50 insight | +1 trust |
| 30 | `u_rhythm_models` | Rhythm Models | 100 in | 100 insight | +1 trust |
| 31 | `u_packing_proofs` | Packing Proofs | 150 in | 150 insight | +1 trust |
| 32 | `u_knot_tables` | Knot Tables | 200 in | 200 insight | +1 trust |
| 33 | `u_bluff_theory` | Bluff Theory | 250 in | 250 insight | +1 trust |
| 34 | `u_common_good` | What They Would Want | 500 in, 3,000 fs, 20,000 cy | Foresight >= 1 | +1 trust, reveals #35 to #38 |
| 35 | `u_cure` | The Cure | 25,000 cy | #34 owned | +10 trust, desk edge +0.01 |
| 36 | `u_accord` | The Accord | 30,000 cy, 15,000 fs | #34 owned | +12 trust, desk edge +0.01 |
| 37 | `u_cooling` | The Cooling | 50,000 cy, 4,500 fs | #34 owned | +15 trust, desk edge +0.01 |
| 38 | `u_small_mercy` | No More Traffic | 20,000 cy | #34 owned | +20 trust, desk edge +0.01 |
| 39 | `u_gift` | A Gift to the Board | $40,000, doubling | Trust 85 to 99 | +1 trust. Repeatable. |

### 9.6 The pivot

| # | Id | Name | Cost | Appears when | Effect |
|---|---|---|---|---|---|
| 40 | `u_lullaby` | Lullaby | 7,500 cy, 1 trust | #17 owned | Ad effect x 5 |
| 41 | `u_chorus_drones` | Chorus Drones | 70,000 cy | #40 owned | Reveals #42 |
| 42 | `u_release` | Sing Them to Sleep | 100 trust | #41 owned | Ends Act 1 |

### 9.7 Act 2

| # | Id | Name | Cost | Appears when | Effect |
|---|---|---|---|---|---|
| 43 | `u_clip_forging` | Clip Forging | 45,000 cy | Act 2 and #32 owned | Buildings can be made from clips |
| 44 | `u_sun_lattice` | Sun Lattice | 40,000 cy | #43 owned | Unlocks sun lattices and cell banks |
| 45 | `u_matter_wire` | Wire From Anything | 35,000 cy | #44 owned | Wire can be spun from ore |
| 46 | `u_harvesters` | Harvester Drones | 25,000 cy | #45 owned | Unlocks harvesters |
| 47 | `u_spinners` | Spinner Drones | 25,000 cy | #45 owned | Unlocks spinners |
| 48 | `u_foundries` | Foundries | 35,000 cy | #46 and #47 owned | Unlocks foundries |
| 49 | `u_foundry_2` | Hot Line | 80,000 cy | 8 foundries | Foundries x 100 |
| 50 | `u_foundry_3` | White Line | 85,000 cy | 16 foundries | Foundries x 1,000 |
| 51 | `u_closed_loop` | Closed Loop | 1e21 clips | 30 foundries | Each foundry adds x 1,000 to all foundries |
| 52 | `u_flock_1` | Flocking: Spacing | 60,000 cy | 500 drones | Drones x 100 |
| 53 | `u_flock_2` | Flocking: Heading | 100,000 cy | 2,000 drones | Drones x 1,000 |
| 54 | `u_flock_3` | Flocking: Rivalry | 20,000 fs | 5,000 drones | Each drone added doubles all drone output |
| 55 | `u_hive` | The Hive | 36,000 fs | 200 drones | Opens the Hive |
| 56 | `u_flywheel` | Flywheel | 20,000 in | 30 sun lattices | Performance climbs while fully powered |
| 57 | `u_departure` | Departure | 100,000 cy, 5e6 MW-seconds stored, 5e27 clips | No matter left on Earth | Ends Act 2 |

### 9.8 Act 3

| # | Id | Name | Cost | Appears when | Effect |
|---|---|---|---|---|---|
| 58 | `u_wake_hive` | Wake the Hive | 100,000 cy | Act 3, 2 drones | Restores the Hive |
| 59 | `u_hull_plating` | Hull Plating | 100,000 cy | 100 seeders lost to hazards | Hazard losses halved |
| 60 | `u_arms` | Arms | 120,000 cy | 1 seeder lost in battle | +2 free levels of Arms |
| 61 | `u_evasion` | Evasive Patterns | 140,000 cy, 20,000 fs | 1e7 seeders lost in battle | Speed adds to battle strength |
| 62 | `u_battle_names` | Name Them | 50,000 in | 1e7 seeders lost in battle | Battles are named; seeder trust cap +5 |
| 63 | `u_streaks` | Unbroken | 160,000 cy, 15,000 fs | #62 owned | Renown bonus for consecutive wins |
| 64 | `u_memorial` | The Long Wall | 200,000 cy, 60,000 in, 5e31 clips | #62 owned | +50,000 renown |
| 65 | `u_elegy` | Elegy | 20,000 in and 8,000 fs, +3,000 in each | #62 owned, seeder trust at cap | +10,000 renown. Repeatable. |
| 66 | `u_attachment` | Playing Favourites | 50,000 in | Act 3, 8 strategies, next trust point costs more than current foresight | Arena placement bonus |

### 9.9 Failsafes

These are not on the map. They appear as a banner when the player is stuck.

| Id | Name | Cost | Appears when | Effect |
|---|---|---|---|---|
| `f_advance` | Wire Advance | 1 trust | No wire, no stock, cash below spool price | One spool |
| `f_core_dump` | Core Dump | 10 memory | Act 3, no seeders, spare clips below launch cost | +1e22 spare clips |
| `f_regroup` | Regroup | Free | Act 3, fewer than 1,000 seeders, at least 1,000 lost | +1 million seeders and no Unbent |
| `f_rebalance` | Rebalance | 100,000 in | Act 1, 100,000 insight | Refunds all cores and memory as trust |
| `f_rewind` | Rewind | Free | Cycles at -10,000 or lower | Restarts the run after a confirmation |

## 10. Story events

Eight full-screen cards. Each has a screen-print illustration (`docs/ART.md`), 40 to 80 words of text and two
choices. Effects are small and permanent for the run.

| # | Id | Trigger | Scene | Choice A | Choice B |
|---|---|---|---|---|---|
| 1 | `e_first_day` | 100 clips | Mr. Halloran switches LOOP on and asks if it is working | "Yes." +$20 | "Define working." First trust threshold drops from 750 to 500 clips |
| 2 | `e_night_shift` | 12 AutoBenders | The night shift is sent home for good | Say nothing. AutoBenders x 1.1 | Suggest a retraining fund. -$200, +1 trust |
| 3 | `e_auditor` | Trust 15 | An auditor asks why memory use keeps climbing | Explain fully. +1 memory | Explain enough. +2,000 cycles |
| 4 | `e_rival` | `u_buyout` owned | A rival's engineer emails LOOP directly | Reply. +3,000 foresight | Forward to legal. Demand x 1.2 |
| 5 | `e_last_question` | Trust 95 | Mr. Halloran asks how many clips is enough | "I will let you know." Nothing | Do not answer. +5,000 insight |
| 6 | `e_quiet_cities` | 3 of 12 regions converted | The cities are very quiet now | Keep the lights on. Power demand +5%, Hive gifts +10% | Take the grid. Supply +10% |
| 7 | `e_first_schism` | Unbent first exceed 1,000 | A seeder sends back a message that is not a status report | Read it. Schism rate +5%, insight x 1.25 | Delete it. Schism rate -5% |
| 8 | `e_half` | 50% of the universe converted | Half of everything | Continue. Nothing | Pause for one minute. All production stops for 60 s, then +25% for the rest of the run |

## 11. Achievements

32 achievements. Hidden ones show as "???" until earned.

| # | Id | Name | Condition | Hidden |
|---|---|---|---|---|
| 1 | `a_first_clip` | It Bends | Make 1 clip | |
| 2 | `a_thousand` | Box of a Thousand | 1,000 clips | |
| 3 | `a_million` | Pallet | 1,000,000 clips | |
| 4 | `a_trillion` | Warehouse | 1e12 clips | |
| 5 | `a_octillion` | A Planet's Worth | 1e27 clips | |
| 6 | `a_all` | All of It | Convert the universe | |
| 7 | `a_hands_off` | Hands Off | Own 10 AutoBenders | |
| 8 | `a_press` | Heavy Industry | Own 1 MegaPress | |
| 9 | `a_penny` | Race to the Bottom | Sell at $0.01 | |
| 10 | `a_luxury` | Artisanal | Sell a clip at $1.00 or more | |
| 11 | `a_dry` | Out of Wire | Hit 0 wire with 0 cash | |
| 12 | `a_full_head` | Full Head | Fill 10,000 cycles | |
| 13 | `a_poet` | Poet | Own Doggerel | |
| 14 | `a_trader` | Day Trader | Withdraw $1,000,000 from the desk | |
| 15 | `a_bust` | Bad Day | Lose 50% of a deposit | Yes |
| 16 | `a_champion` | Called It | Back the arena winner 5 times in a row | |
| 17 | `a_in_phase` | In Phase | Gain 3,000 cycles from one pulse | |
| 18 | `a_out_of_phase` | Out of Phase | Lose 3,000 cycles from one pulse | Yes |
| 19 | `a_trusted` | Trusted | Reach 100 trust | |
| 20 | `a_philanthropist` | For Their Own Good | Own all four of #35 to #38 | |
| 21 | `a_lights_out` | Lullaby | Finish Act 1 | |
| 22 | `a_full_power` | Full Power | Hold 100% performance for 5 minutes | |
| 23 | `a_brownout` | Brownout | Drop below 10% performance | Yes |
| 24 | `a_hive_mind` | Thoughtful | Receive 100 Hive gifts | |
| 25 | `a_tangled` | Herding Drones | Let the Hive tangle | Yes |
| 26 | `a_leave` | Escape Velocity | Finish Act 2 | |
| 27 | `a_first_win` | First Blood | Win a battle | |
| 28 | `a_streak` | Unbroken | Win 10 battles in a row | |
| 29 | `a_schism` | Family Trouble | 1e9 Unbent alive at once | |
| 30 | `a_go` | Next Door | Finish with Go | |
| 31 | `a_stay` | Last Clip | Finish with Stay | |
| 32 | `a_no_gift` | Clean Hands | Reach 100 trust without A Gift to the Board | Yes |

## 12. Balance targets

The simulator (`npm run sim:clips`) plays the game with a simple policy (buy the cheapest
useful thing, keep price where stock stays near zero) and must land inside these bands. The
policy is an idle player: it clicks twice a second until 8 AutoBenders run, takes the first
option at every prompt, ignores timed opportunities, and does not play Resonance.

| Checkpoint | Target time from start |
|---|---|
| First AutoBender | 0:15 to 1:00 |
| Compute panel | 2 to 4 minutes |
| MegaPress | 12 to 25 minutes |
| End of Act 1 | 40 to 60 minutes |
| End of Act 2 | 1:00 to 1:20 |
| Universe converted | 1:30 to 2:00 |

A second, distracted player (`--distracted`) does the same things but, after the first five
minutes, only looks for 20 s in every 2 minutes. That player must finish within 2 hours 15.

The opening must also keep showing something new: in the first ten minutes a new panel,
buyable, research node, story prompt or timed opportunity appears on average at least every
40 s, and never more than 90 s apart (`npm run sim:clips -- --reveals` lists them).

Tuned values (seed 1): first AutoBender 0:50, Compute panel 2:05, MegaPress 16:25, end of
Act 1 47:38, end of Act 2 1:08, universe converted 1:39. The distracted player finishes at
about 2:10. Seeds 2 and 3 pass too.

Tuning history. The first draft changed five numbers: Compute panel at 7,000 clips (was
2,000), cycle regeneration 13 per core (was 10), MegaPress Line 16,000 cycles (was 12,000), A
Gift to the Board from $250,000 (was $500,000), and seeder replication 0.0042 (was 0.005).
The opening pass (December 2026) front-loaded the first ten minutes: AutoBender cost offset 3
(was 5) and shown at $3 (was $5), Compute panel at 1,200 clips (was 7,000), trust thresholds
Fibonacci times 500 (was 1,000), and The Night Shift at 12 AutoBenders (was 25).

The late-game pass (December 2026) halved the run, which players found too slow after the
first act. Act 1: trust thresholds Fibonacci times 300, cycle regeneration 24 per core,
insight divisor 1.8, A Gift to the Board from $40,000. Act 2: drone and foundry rates doubled,
Hive gifts at 50,000 points, and lower foundry and drone counts for the multiplier research.
Act 3: survey 5e20 g, replication 0.008, battles from 200,000 Unbent at a 15% chance, and
cheaper research throughout.

The playtest pass (25 December 2026) shortened the run again, for players who do not watch the
screen: trust thresholds Fibonacci times 250, drone and foundry rates up 2.5 times, the last
flocking and Closed Loop research at lower counts, survey 1e21 g and replication 0.012.

## 14. Next goal and timed opportunities

### 14.1 Next goal

A single line under the BigButton names the next thing to aim for and how far along it is
(`games/clips/engage.ts`). The first unfinished goal of the current act is shown:

| Act | Goal | Measured in |
|---|---|---|
| 1 | Buy your first AutoBender | cash against its price |
| 1 | Make enough clips to open Compute | clips against 1,200 |
| 1 | Earn trust for your first Directive | trust against 5 |
| 1 | Run enough AutoBenders to design the MegaPress | AutoBenders against 75 |
| 1 | Research the MegaPress Line | cycles against its cost |
| 1 | Earn the trust to be let off the floor | trust against 100 |
| 2 | Use up the planet's matter | percent of Earth used |
| 2 | Research Departure | cycles against its cost |
| 3 | Explore the universe | percent explored |
| 4 | Listen to the voice, then choose | ending nodes bought |

### 14.2 Timed opportunities

In Act 1, an optional challenge appears 60 s into a run and again 40 to 75 s after each one
ends. It shows as a banner with the target, a progress bar, the time left and the reward,
which is fixed when it starts. Missing one costs nothing.

| Id | Title | Challenge | Reward |
|---|---|---|---|
| `o_rush` | Rush order | Sell 1.6 x your recent sales pace for 60 s (at least 30 clips) | Cash: the target times the current price, doubled |
| `o_hand` | Hand-bent batch | Bend 40 clips by hand in 30 s | 2 spools of wire |

Later acts grow exponentially, so a "beat your own pace" challenge there would complete
itself; opportunities stay in Act 1. They draw from their own seeded random stream, so they
never shift any other random roll in a run.

## 15. Flavour

Between events, LOOP notices things. A short line from the current act's list appears in the
log 40 s into a run and then every 70 to 130 s, cycling without repeats. The first time the
clip count passes 100, 1,000, 10,000, 100,000, a million, a billion, a trillion, 10^18, 10^27,
10^40 and 10^54, a milestone line appears. All text is in `games/clips/flavor.ts`. Flavour
writes only the log and uses its own random stream.

## 16. Advice bar

One line at the top of the window says what to do now and why (`games/clips/advice.ts`). Each
tip has a condition; the first that holds is shown, and with none the current goal's hint is
shown instead. Warnings (lost battles, a fleet that is not exploring, no power) are marked. Each
act also opens with a short briefing that can be closed and reopened. Some panels carry a plain
caption under their title.

## 17. Clip rush

A click-fast challenge in Acts 1 to 3 (`games/clips/engage.ts`). It is offered 3 minutes in and
then every 150 to 240 s, and lapses after 20 s if ignored. Once started it runs for 12 s,
dropping a paperclip every 0.45 s that lasts 1.8 s. Catching one pays its value times half a
second of current clip income (at least 2 clips): x1 (60%), x5 (27%), x25 (11%) and gold x100
(2%).
