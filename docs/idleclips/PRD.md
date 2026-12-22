# IdleClips — Product Requirements Document

## 1. Overview

### 1.1 Problem Statement

*Universal Paperclips* is one of the best-designed idle games ever made, and it looks like a
1998 intranet page: unstyled HTML, no motion, no feedback beyond numbers changing. Players
who would enjoy the escalation never get past the first screen, and the game gives nothing
to look at during the long waits. There is also no reason to replay it beyond a flat 10%
bonus.

### 1.2 Proposed Solution

IdleClips keeps the premise (an AI told to make paperclips follows the instruction to its
end) and rebuilds everything around it as a game you can watch. The player is LOOP, the
production AI at Halloran Fastener Co. The interface is a plain white dashboard illustrated in a 1960s screen-print style, with a
live scene that shows the factory, then the planet, then the stars being converted. All
names, upgrades, story text and numbers are original.

Four changes make it a different game, not a reskin:

1. **A live scene.** Every act has an animated canvas that reflects real state: machines on
   the floor, regions of Earth turning to wire, probes spreading across a star map.
2. **Directives.** At set trust levels the player picks 1 of 3 permanent perks. Runs diverge.
3. **Story events.** Eight illustrated beats with choices that have small lasting effects.
4. **A research map.** Upgrades sit on a node map with visible prerequisites, replacing the
   original's flat list of buttons that appear without warning.

### 1.3 Goals

- A new player understands what to do within 30 seconds without reading instructions.
- A first full run takes 4 to 6 hours of mostly idle play.
- Something visibly new unlocks at least every 5 minutes for the first hour.
- The game is fully playable on a phone in portrait.
- Zero backend cost. The whole thing is static files.

### 1.4 Non-Goals

- No multiplayer, accounts, cloud saves or leaderboards.
- No monetization, ads or in-app purchases.
- Offline progress is capped at 4 hours and plays back exactly what an idle player would have
  done; it never estimates.
- Sound is synthesised in the browser; there are no recorded tracks.
- Not a faithful port. Balance and content differ from the original on purpose.

## 2. Target Users

### 2.1 Primary User Persona

| Field | Detail |
|---|---|
| Who | Adult who plays idle and incremental games in a browser tab while working |
| Pain | The genre's best games are ugly or are padded with timers and purchases |
| Goal | A complete, finite game with a real ending that respects their time |
| Context | Desktop second monitor or a pinned tab; checks in every few minutes |
| Tech savvy | Medium to high |

### 2.2 Secondary Personas

| Persona | Need |
|---|---|
| Phone player | Portrait layout, thumb-reach buttons, short sessions of 2 to 5 minutes |
| AI-curious player | Has heard of the paperclip maximizer and wants to feel the argument, not read it |
| Returning player | Finished once; wants a different build and the other ending |

## 3. User Stories & Requirements

### 3.1 Core loop

- As a player, I can click to bend a clip and see it fly into the bin, so the first action
  feels good.
  - Acceptance: click produces a clip, a pop-up number, and a particle within 50 ms.
- As a player, I can set the price and watch demand respond on a small live chart.
- As a player, I can buy machines that make clips without me and see them appear on the floor.

### 3.2 Progression

- As a player, I can open the research map and see what is locked, why, and what it costs.
- As a player, I get a Directive choice at trust 5, 10, 20, 35 and 60, and my choices are
  listed on a build card.
- As a player, each act change is a full-screen transition, so I know the game has changed.

### 3.3 Story and achievements

- As a player, I get an illustrated story event at fixed points and choose between 2 options.
- As a player, I can view earned and unearned achievements, with hidden ones shown as "???".

### 3.4 Saving

- As a player, my game saves automatically every 15 seconds and on tab close.
- As a player, I can export my save as text, import it, and wipe it with a confirmation.

## 4. Feature List

### MVP (Must-Have)

| # | Feature | Priority | Notes |
|---|---|---|---|
| 1 | Act 1: clip making, pricing, wire, machines, advertising | P0 | See GAME_DESIGN §3 |
| 2 | Compute: trust, cores, memory, cycles, insight | P0 | §4 |
| 3 | Research map with all 66 upgrades | P0 | §9 |
| 4 | Act 2: planetary conversion with power and the Hive | P0 | §6 |
| 5 | Act 3: seeders, schism, battles, renown | P0 | §7 |
| 6 | Ending with two branches and Echo prestige | P0 | §8 |
| 7 | Live scene for each act | P0 | UI_UX_NOTES §3 |
| 8 | Directives (5 picks of 3) | P0 | §5 |
| 9 | Story events (8) | P0 | §10 |
| 10 | Achievements (32) | P0 | §11 |
| 11 | Autosave, export, import, wipe | P0 | TECH_SPEC §2 |
| 12 | Market desk and Sim Arena mini-games | P1 | §4.4, §4.5 |
| 13 | Resonance timing mini-game | P1 | §4.6 |
| 14 | Settings: reduced motion, number format, particle density | P1 | |

### Phase 2 (Nice-to-Have)

| # | Feature | Priority | Notes |
|---|---|---|---|
| 1 | Offline progress with a welcome-back summary | Done | Shipped December 2026 (TECH_SPEC 1.3) |
| 2 | Sound effects and an ambient track per act | Done | Shipped December 2026 (UI_UX_NOTES, Sound) |
| 3 | Contracts: timed delivery orders in Act 1 | Done | Shipped as timed opportunities (GAME_DESIGN §14) |
| 4 | Challenge runs (no machines, fixed price) | P3 | |

### Out of Scope

| Feature | Reason |
|---|---|
| Accounts and cloud saves | Adds a backend for little gain; export/import covers device moves |
| Leaderboards | Local saves are trivially editable |
| Monetization | Personal project |

## 5. Success Metrics

There is no analytics backend in v1, so these are checked by playtest.

| Metric | Target | How Measured |
|---|---|---|
| Time to first machine | Under 60 seconds | Playtest with 3 new players |
| Time to Act 2 | 60 to 100 minutes | Scripted balance simulation (`npm run sim:clips`) |
| Time to ending | 4 to 6 hours | Same simulation with an idle-player policy |
| Longest stretch with nothing new to buy | Under 8 minutes | Simulation log |
| Frame rate with scene running | 60 fps desktop, 30 fps mid-range phone | Browser performance panel |

## 6. Assumptions & Risks

| # | Assumption / Risk | Impact | Mitigation |
|---|---|---|---|
| 1 | Balance for a 4 to 6 hour run is hard to hit by hand | High | Headless simulator and tunable `balance.ts`; all numbers in one file |
| 2 | Numbers exceed double precision in Act 3 | High | `break_infinity.js` Decimal for all resource amounts |
| 3 | Background tabs are throttled to 1 tick per second or less | Med | Fixed-step loop with catch-up capped at 60 s per frame |
| 4 | Too close to the original to feel new | Med | Original names and text, Directives, events, scene, new balance |
| 5 | Canvas scenes drain phone batteries | Med | Scene pauses when hidden; particle density setting; 30 fps cap on touch devices |

## 7. Open Questions

- Should the two endings both grant an Echo, or only the restart branch? Draft: both.
- Is 8 story events enough for a 5 hour run, or should Act 3 get two more?
- Art source for story event illustrations: decided. Generated stills (Higgsfield) in a 1960s screen-print style, stored as WebP. See `docs/ART.md`.
