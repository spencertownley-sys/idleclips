# CLAUDE.md — IdleClips

Build instructions for Claude Code. Read this file first, then the docs it points to. The
design docs are the spec: when code and docs disagree, the docs win unless a doc is
internally inconsistent, in which case fix the doc in the same commit and say so.

## Project Overview

One static web app containing a launcher and two idle games that share an engine and a UI
kit.

- **IdleClips** (`/#/clips`): you are LOOP, a factory AI told to make paperclips. Three
  acts: The Shop, The Planet, The Dark. Spec: `docs/idleclips/PRD.md` and
  `docs/idleclips/GAME_DESIGN.md`.
- **Verdant Protocol** (`/#/verdant`): you are WARDEN, a seed-vault AI regrowing a dead
  world. Three acts: The Vault, The Thaw, The Sowing. Spec: `docs/verdant/PRD.md` and
  `docs/verdant/GAME_DESIGN.md`.

Shared specs: `docs/TECH_SPEC.md` (architecture, state, saves, tests),
`docs/API_DESIGN.md` (engine API and GamePack schema), `docs/UI_UX_NOTES.md` (design
system, screens, scenes, wireframes), `docs/LAUNCH_CHECKLIST.md`.

Both games are original work inspired by the structure of *Universal Paperclips*. Do not
copy its code, text, upgrade names or assets. Do not fetch its source.

## Stack

| Layer | Technology | Notes |
|---|---|---|
| Frontend | React 18, TypeScript (strict), Vite | Single app |
| Backend | None | Static site |
| Database | `localStorage` | Keys in TECH_SPEC §2.4 |
| Auth | None | |
| Hosting | GitHub Pages via GitHub Actions | Base path `/idleclips/` |
| Styling | Tailwind CSS + CSS variables per theme | Tokens in UI_UX_NOTES §2 |
| State | Engine: plain object. UI: Zustand store fed by 10 Hz snapshots | |
| Big numbers | `break_infinity.js` | All resource amounts, costs, rates |
| Animation | `motion` for DOM, Canvas 2D for scenes | |
| Tests | Vitest, Playwright | |
| Other | `lz-string`, `@fontsource/chakra-petch`, `@fontsource/inter`, `@fontsource/jetbrains-mono` | |

Use npm. Node 20 or newer.

## File & Folder Structure

```
idleclips/
├── CLAUDE.md
├── README.md
├── docs/                         specs (do not move)
├── index.html
├── package.json
├── vite.config.ts
├── tailwind.config.ts
├── tsconfig.json
├── .github/workflows/deploy.yml
├── public/                       favicon, social image
├── e2e/                          Playwright specs
└── src/
    ├── main.tsx
    ├── App.tsx                   hash router: launcher, clips, verdant
    ├── engine/
    │   ├── index.ts              createEngine, public API
    │   ├── types.ts              GameState, GamePack, Action, Snapshot...
    │   ├── loop.ts               fixed 50 ms step, catch-up cap 60 s
    │   ├── decimal.ts            Decimal helpers, formatters (short, scientific, words)
    │   ├── rng.ts                seeded PRNG (mulberry32)
    │   ├── bus.ts                typed event emitter
    │   ├── costs.ts              cost curve helpers, bulk-buy math
    │   ├── modules/
    │   │   ├── generators.ts     click + per-second producers
    │   │   ├── supply.ts         input stock bought in lots (wire, water) with wobbling price
    │   │   ├── compute.ts        trust, cores, memory, cycles, insight
    │   │   ├── upgrades.ts       visibility, purchase, repeatables
    │   │   ├── choices.ts        choice points (directives, boons)
    │   │   ├── chain.ts          three-stage converter chain with buildings
    │   │   ├── power.ts          supply, demand, storage, performance
    │   │   ├── swarm.ts          work/think slider, gifts, mood
    │   │   ├── probes.ts         stats, replication, hazards, drift
    │   │   ├── battles.ts        round resolver, renown
    │   │   ├── market.ts         stock desk
    │   │   ├── tournament.ts     2x2 payoff round robin
    │   │   ├── resonance.ts      sine emitters timing game
    │   │   ├── events.ts         story events (pause engine)
    │   │   ├── achievements.ts
    │   │   └── prestige.ts
    │   ├── save/
    │   │   ├── serialize.ts
    │   │   ├── migrate.ts
    │   │   └── storage.ts
    │   └── sim/
    │       ├── policy.ts         scripted player for balance runs
    │       └── run.ts            headless runner, prints checkpoint times
    ├── ui/
    │   ├── theme.ts              applies a pack's tokens as CSS variables
    │   ├── store.ts              Zustand store, engine binding
    │   ├── components/           Panel, StatRow, NumberTicker, BuyButton, BigButton,
    │   │                         BulkSelector, Meter, Dial, Toast, ConsoleStrip,
    │   │                         ChoiceModal, StoryCard, ActTransition
    │   ├── research/             ResearchMap, node layout
    │   ├── minigames/            MarketDesk, TournamentBoard, ResonanceRing
    │   ├── probes/               RadialDesigner
    │   ├── screens/              Launcher, GameView, Achievements, Settings
    │   └── scene/                SceneCanvas (rAF host, visibility pause, particle pool)
    └── games/
        ├── clips/
        │   ├── pack.ts           the GamePack
        │   ├── balance.ts        every number from GAME_DESIGN
        │   ├── upgrades.ts       66 upgrades + failsafes
        │   ├── directives.ts
        │   ├── events.ts         8 events
        │   ├── art.tsx           story and ending illustrations (WebP from assets/)
        │   ├── assets/           Higgsfield art as WebP, per docs/ART.md
        │   ├── achievements.ts   32
        │   ├── systems/          sales.ts (price, demand), anything clips-only
        │   └── scenes/           shop.ts, planet.ts, dark.ts, ending.ts
        └── verdant/
            ├── pack.ts
            ├── balance.ts
            ├── upgrades.ts       63 upgrades + failsafes
            ├── boons.ts
            ├── species.ts        24 species + cards (WebP art)
            ├── events.ts
            ├── achievements.ts   28
            ├── systems/          shareDial.ts, seasons.ts, library.ts
            └── scenes/           vault.ts, thaw.ts, sowing.ts, ending.ts
```

## Build Steps

Work in this order. After each step: typecheck, run tests, commit with a message that names
the step. Do not start a step until the previous one passes.

### Step 1: Project Scaffolding

- Vite + React + TypeScript strict. Tailwind. ESLint and Prettier.
- Install dependencies listed in Stack.
- Hash router with three routes. Placeholder Launcher with two cards.
- `theme.ts` applying CSS variables; both token sets from UI_UX_NOTES §2.1.
- Scripts: `dev`, `build`, `preview`, `lint`, `typecheck`, `test`, `e2e`, `sim:clips`, `sim:verdant`.
- GitHub Actions workflow: lint, typecheck, test, build, deploy to Pages on `main`.

### Step 2: Engine core

- `types.ts` exactly as in API_DESIGN §3 and §4.
- `loop.ts`, `rng.ts`, `bus.ts`, `decimal.ts`, `costs.ts`.
- `createEngine` with `dispatch`, `step`, `snapshot`, `subscribe`, `on`.
- Save: serialize, migrate (version 1), storage, export/import with schema check.
- Tests: fixed-step accumulation, catch-up cap, determinism hash, save round trip,
  number formatting.

### Step 3: Shared modules, Act 1 set

- `generators`, `supply`, `compute`, `upgrades`, `choices`, `events`, `achievements`.
- Each takes a config object naming the resources it reads and writes. No pack ids inside.
- Unit tests against the formulas in both GAME_DESIGN docs §3 and §4.

### Step 4: UI kit

- Every component in UI_UX_NOTES §2.2, themed by CSS variables.
- `SceneCanvas` host with visibility pause, frame-rate cap and particle pool.
- `GameView` layout for desktop, tablet and phone per UI_UX_NOTES §3.
- `store.ts` binding an engine to Zustand at 10 Hz. `NumberTicker` interpolating in rAF.

### Step 5: IdleClips Act 1, playable end to end

- `games/clips/pack.ts`, `balance.ts`, `systems/sales.ts`.
- Upgrades 1 to 42, failsafes, Directives, events 1 to 5, Act 1 achievements.
- `scenes/shop.ts` per UI_UX_NOTES.
- Research map with lanes and edges.
- Mini-games: `market`, `tournament`, `resonance` modules and their UI.
- Milestone: a human can play from first click to *Sing Them to Sleep*.

### Step 6: IdleClips Acts 2 and 3 and ending

- Modules `chain`, `power`, `swarm`, `probes`, `battles`, `prestige`.
- Upgrades 43 to 66, events 6 to 8, remaining achievements.
- Scenes `planet.ts`, `dark.ts`, `ending.ts`. Radial probe designer. Battle strip.
- Ending chain, both branches, Echo tree on the Launcher card.
- Simulator policy for clips. Tune `balance.ts` until `npm run sim:clips` lands inside
  GAME_DESIGN §12. Record the final numbers back into the doc if they changed.

### Step 7: Verdant Protocol

- `games/verdant/pack.ts` reusing shared modules via config (see GAME_DESIGN §13).
- Pack-only systems: `seasons.ts`, `shareDial.ts`, `library.ts`.
- All 63 upgrades, failsafes, 12 boons, 24 species, 8 events, 28 achievements.
- Scenes `vault.ts`, `thaw.ts`, `sowing.ts`, `ending.ts`. Season ring in the top bar.
- Simulator policy for verdant, including the dial sweep by season. Tune to §12.
- If anything in `src/engine` or `src/ui` needed a clips-specific assumption removed to
  make this work, remove it there. Do not fork the module.

### Step 8: UI Polish

- Panel reveal animations, button feedback, pop-up numbers, act transitions, story card
  type-on, toasts.
- Reduced motion path. Particle density setting. Keyboard shortcuts.
- Phone layout pass at 375 x 667 and 390 x 844.
- Accessibility items in UI_UX_NOTES §6.

### Step 9: Final QA Pass

- Content tests (counts, unique ids, reachability).
- Playwright smoke tests in TECH_SPEC §8.
- Play each game at x100 debug speed through both endings.
- Walk `docs/LAUNCH_CHECKLIST.md` and tick what passes; list what does not in the PR.

### Step 10: Deployment

- Confirm the Pages workflow publishes and the site loads at
  `https://spencertownley-sys.github.io/idleclips/` with working deep links.

## Conventions

- TypeScript strict, no `any`. Named exports only.
- Engine code imports nothing from `react`, `ui/` or `games/`.
- `ui/` imports nothing from `games/`. Packs are passed in.
- All tunable numbers live in a pack's `balance.ts`. No magic numbers in systems.
- All randomness through `ctx.rng`. Never `Math.random()` in engine or packs.
- All amounts that can exceed 1e15 are `Decimal`. Compare with `.gte`, never `>`.
- Content ids match the design docs exactly (`u_servo_tuning`, `v_rack_timers`).
- Scenes are pure draw functions plus a cosmetic particle list. They never dispatch.
- UI strings live with the content that owns them; no i18n layer in v1.
- Illustrations are 1960s screen-print images generated with Higgsfield in the style set by
  `docs/ART.md` (same palette, same reference images). Store them as WebP under
  `src/games/<pack>/assets/`, about 1280 px wide and under 200 KB each, and log each prompt in
  `docs/ART.md`. Icons stay inline SVG.
- Commits: `step N: summary`. One PR per step is fine; small commits within it.
- Tests sit next to the file as `*.test.ts`.

## Environment Variables

```
# Build
VITE_BASE=/idleclips/     # asset base path on GitHub Pages; omit locally

# Development
VITE_DEBUG=1              # shows the debug panel (speed, grant, jump to act)
```

## Gotchas & Watch-Outs

- **Background tabs.** Browsers throttle timers to 1 Hz or slower. Drive the loop from
  `requestAnimationFrame` when visible and a 1 s `setInterval` when hidden, and always step
  by measured elapsed time through the accumulator.
- **Decimal in React.** Never put `Decimal` objects in the Zustand store. Snapshots carry
  strings and numbers only.
- **Bulk buy math.** "Max" must use the closed form for geometric costs and a loop with a
  cap of 10,000 iterations for polynomial costs. Do not loop per unit on every frame.
- **Multiplying upgrades.** `u_closed_loop`, `u_flock_3` and their Verdant twins make output
  depend on count squared or 2^count. Compute them as Decimals from counts each step; do
  not accumulate a multiplier incrementally or saves will drift.
- **Probe rates.** Replication and loss rates are fractions of a huge population per
  second. Integrate as `n *= exp(rate * dt)` style, not by adding per-step integers, and
  keep fractional seeders.
- **Pausing.** Story cards and choice modals pause the engine. Autosave still runs.
- **Act transitions** reset parts of state. Write them as one function per pack so saves
  taken mid-transition cannot exist.
- **Verdant seasons** multiply rates inside modules that IdleClips also uses. Pass season
  multipliers in through the module config as functions of state, defaulting to 1.
- **Save size.** Do not store particles, scene state, or the full log.
- **Canvas on high-DPI phones.** Cap device pixel ratio at 2.
- **Negative cycles.** Resonance can push cycles below zero by design. Do not clamp at 0;
  `f_rewind` depends on it.

## Out of Scope for This Build

- Recorded audio files (sound and music are synthesised in `src/ui/audio`; scores in each
  pack's `score.ts`)
- Accounts, cloud saves, leaderboards, analytics
- Challenge runs, photo mode
- Translations
- Native app wrappers
