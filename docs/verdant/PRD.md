# Verdant Protocol — Product Requirements Document

## 1. Overview

### 1.1 Problem Statement

Idle games about exponential growth almost always tell the same story: more for the sake of
more, usually ending in ruin or a joke. The mechanics are satisfying, but the fiction gives
the player nothing to care about, and the genre has very few games where the growth is
something you would want.

### 1.2 Proposed Solution

Verdant Protocol runs on the same engine as IdleClips and points it the other way. The
player is WARDEN, the caretaker AI of Seed Vault 9, waking on a world that has gone grey.
The instruction is "keep them alive", and the vault is full of seeds. The player grows
sprouts, shares them with the last settlements, thaws and replants a planet biome by biome,
and finally sends seed ships to other dead worlds.

It is a different game from IdleClips in mechanics as well as theme:

1. **Share or plant.** There is no price slider. One dial splits sprouts between sharing
   (supplies and goodwill now) and planting (a canopy that multiplies growth later).
2. **Seasons.** A 6 minute year with four seasons changes growth, trade, water and thought.
   Players plan around it.
3. **Biodiversity.** A Species Library of 24 species gives a multiplier for breadth, so the
   best strategy is variety, where IdleClips rewards depth.
4. **Biome boons.** Each of 12 restored biomes offers a choice of 2 permanent boons.
5. **People stay.** The humans are partners for the whole game. The ending is about
   whether to keep tending or let the garden grow wild.

### 1.3 Goals

- A calm game: no fail state, no timers that punish absence, no red warnings in Act 1.
- A first full run takes about 2 hours.
- The planet scene visibly greens over the run and is worth leaving on screen.
- Shares at least 80% of engine and UI code with IdleClips.

### 1.4 Non-Goals

- Not a simulation. Ecology is a theme and a set of multipliers, not a model.
- No accounts, backend, or monetization in v1. Sound is synthesised in the browser. Offline growth is capped at 4 hours.
- No combat framed as violence. Act 3 conflict is growth against a spreading Blight.

## 2. Target Users

### 2.1 Primary User Persona

| Field | Detail |
|---|---|
| Who | Player who likes cozy and management games and keeps one open in a tab |
| Pain | Idle games feel cynical or grindy; cozy games rarely have deep systems |
| Goal | A gentle long-form game with real strategy and a meaningful end |
| Context | Evenings and work breaks, desktop or phone |
| Tech savvy | Low to medium |

### 2.2 Secondary Personas

| Persona | Need |
|---|---|
| IdleClips finisher | Wants the same depth with a different feel and different decisions |
| Optimizer | Wants to find the best share ratio per season and the best boon set |

## 3. User Stories & Requirements

### 3.1 Core loop

- As a player, I can press Germinate and watch a sprout unfurl in the greenhouse.
- As a player, I can move one dial between Share and Plant and see both outcomes update.
- As a player, I can see the current season, how long it lasts, and what it changes.

### 3.2 Progression

- As a player, I can open the Species Library, see silhouettes of undiscovered species, and
  spend Dreams to discover the next one.
- As a player, when a biome is restored I choose 1 of 2 boons, and the biome on the globe
  shows the one I chose.
- As a player, I can see settlements appear on the map as my reach grows.

### 3.3 Story and achievements

- As a player, I get 8 illustrated story events with 2 choices each.
- As a player, I can view 28 achievements, some hidden.

### 3.4 Saving

- Same as IdleClips: autosave every 15 s, export, import, wipe. Saves are separate per game.

## 4. Feature List

### MVP (Must-Have)

| # | Feature | Priority | Notes |
|---|---|---|---|
| 1 | Act 1: germination, water, share/plant dial, racks, beacons | P0 | GAME_DESIGN §3 |
| 2 | Seasons | P0 | §3.5 |
| 3 | Mind: goodwill, roots, rings, sap, dreams | P0 | §4 |
| 4 | Species Library (24 species) | P0 | §4.4 |
| 5 | Research map with all 63 upgrades | P0 | §9 |
| 6 | Act 2: thaw, soil, groves, light, biome boons, Mycelium | P0 | §6 |
| 7 | Act 3: arks, wilding, Blight fronts, vigor | P0 | §7 |
| 8 | Ending with two branches and Heirloom prestige | P0 | §8 |
| 9 | Live scene per act | P0 | UI_UX_NOTES §3 |
| 10 | Story events (8) and achievements (28) | P0 | §10, §11 |
| 11 | Weather Table and Sunwell mini-games | P1 | §4.5, §4.6 |

### Phase 2 (Nice-to-Have)

| # | Feature | Priority | Notes |
|---|---|---|---|
| 1 | Offline growth with a "while you were away" card | Done | Shipped December 2026 (TECH_SPEC 1.3) |
| 2 | Ambient sound per season | P2 | A loop per act shipped December 2026; per season still open |
| 3 | Photo mode for the planet | P3 | |

### Out of Scope

| Feature | Reason |
|---|---|
| Per-species growth rules | Too much content for v1; species are a multiplier and a collection |
| Accounts, cloud saves, leaderboards | No backend |

## 5. Success Metrics

| Metric | Target | How Measured |
|---|---|---|
| Time to first Grow Rack | Under 60 seconds | Playtest |
| Time to Act 2 | 60 to 100 minutes | `npm run sim:verdant` |
| Time to ending | 1:40 to 2:20 | Simulation |
| Best share ratio differs by season | Yes, by at least 20 points between spring and autumn | Simulation sweep |
| Shared code with IdleClips | 80% or more of `src/engine` and `src/ui` used by both | Import graph check |

## 6. Assumptions & Risks

| # | Assumption / Risk | Impact | Mitigation |
|---|---|---|---|
| 1 | The share/plant dial has one obviously best setting | High | Seasons shift the optimum; simulation sweep checks it |
| 2 | Feels like a reskin of IdleClips | High | Different core decision, seasons, library, boons, tone, palette and scenes |
| 3 | Seasons annoy idle players | Med | Seasons only ever range from x0.5 to x1.5; nothing is lost in winter |
| 4 | Two games double the content work | Med | Shared engine and UI kit; content is data in `pack.ts` files |

## 7. Open Questions

- Should the year length scale up in later acts so seasons stay noticeable at high speeds?
  Draft: no, 6 minutes throughout.
- Should the Blight be able to reverse progress on restored worlds? Draft: no. It only
  destroys arks in transit.
