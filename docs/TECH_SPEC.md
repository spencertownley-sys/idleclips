# IdleClips — Technical Specification

Covers the shared engine, the UI shell, and both games (IdleClips and Verdant Protocol).

## 1. Architecture Overview

### 1.1 System Diagram (described in text)

```
Browser tab
├── App shell (React)
│   ├── Launcher  /#/            pick a game, see saves and prestige
│   ├── Game view /#/clips       loads the clips GamePack
│   └── Game view /#/verdant     loads the verdant GamePack
│
├── Engine (pure TypeScript, no React, no DOM)
│   ├── loop        fixed 50 ms step, accumulator, catch-up cap
│   ├── state       one plain object per running game
│   ├── modules     generators, supply, compute, upgrades, choices, chain, power,
│   │               swarm, probes, battles, minigames, events, achievements, prestige
│   ├── bus         typed event emitter (engine -> UI)
│   └── save        serialize, migrate, load, export, import
│
├── UI kit (React + Tailwind + Motion)
│   └── panels, cards, buttons, number tickers, research map, modals, toasts
│
├── Scenes (Canvas 2D, requestAnimationFrame)
│   └── one renderer per act per game; reads engine state, never writes it
│
└── localStorage   saves, prestige, settings
```

There is no server. The build output is static files.

Data flow is one-way: UI calls engine **actions**; the engine mutates its state on the next
step; the engine publishes a **snapshot** to a Zustand store 10 times per second; React
renders from the store. Scenes read engine state directly each frame because they need
60 fps and do not need React.

### 1.2 Tech Stack Decision Table

| Layer | Choice | Rationale |
|---|---|---|
| Frontend | React 18 + TypeScript (strict) + Vite | Fast dev loop, static output, typed content packs |
| Backend / API | None | Single-player, local saves |
| Database | `localStorage` | Saves are under 50 KB; no need for IndexedDB |
| Auth | None | |
| Big numbers | `break_infinity.js` | Act 3 passes 1e55; doubles lose integer precision at 9e15 |
| UI state | Zustand | Selector subscriptions keep re-renders small at 10 Hz |
| Styling | Tailwind CSS with CSS variables per theme | Two games share components and differ by tokens |
| Motion | Motion (Framer Motion) for UI; Canvas 2D for scenes | DOM animation for panels, canvas for thousands of particles |
| Routing | Hash routes via a 30-line custom hook | Works on GitHub Pages with no rewrite rules |
| Fonts | `@fontsource` packages, self-hosted | No third-party requests |
| Hosting (FE) | GitHub Pages | Free, already tied to the repo |
| CI/CD | GitHub Actions: lint, typecheck, test, build, deploy on `main` | |
| Monitoring | None in v1 | No backend; errors surface in an in-app error boundary with a "copy report" button |
| Tests | Vitest (unit, simulation), Playwright (smoke) | |

### 1.3 Key Architectural Decisions

1. **One app, two GamePacks.** A GamePack is a typed object that declares resources,
   systems, upgrades, events, achievements, theme and scenes. The engine and UI kit know
   nothing about paperclips or sprouts. This is what makes the second game cheap, and it is
   the rule most worth protecting: no game-specific strings or ids in `src/engine` or `src/ui`.
2. **The engine is pure and deterministic.** Given a state, a seed and a list of actions
   with timestamps, it always produces the same result. All randomness goes through a
   seeded PRNG stored in state. This makes the balance simulator and unit tests possible.
3. **Fixed timestep.** The loop accumulates real time and runs 50 ms steps. If more than
   60 s has accumulated (throttled tab), it runs 60 s worth and discards the rest.
4. **Offline progress by playback.** On load, if the save is more than 60 s old, the time
   away (capped at 4 hours) is played back through the same fixed steps before the live loop
   starts, in 120 s chunks that yield to the page between them, behind a "catching up"
   screen (`src/engine/offline.ts`). Nothing is estimated: the run is exactly what would
   have happened with the tab open and the player idle. Story events still pause the game,
   so playback stops at one. A welcome-back summary lists what grew, achievements earned, an
   act change, and when growth stalled (an input ran out).
5. **Decimal everywhere a number can grow.** Resource amounts, costs and rates are
   `Decimal`. Counts that stay small (levels, flags, timers) are plain numbers.
6. **Content is data plus small functions.** Upgrades are objects with `visible(state)`,
   `cost`, and `apply(state)`. Formulas in the design docs map one-to-one to functions in
   `balance.ts`.
7. **Scenes never own state.** A scene is `(ctx, state, dt, theme) => void` plus its own
   cosmetic particle list. Turning scenes off must not change the game.

## 2. Data Model

### 2.1 GameState

```ts
interface GameState {
  packId: 'clips' | 'verdant';
  version: number;            // save schema version
  seed: number;               // PRNG state
  time: number;               // seconds of simulated play this run
  act: 1 | 2 | 3 | 4;         // 4 = ending
  resources: Record<string, Decimal>;
  counts: Record<string, number>;     // buildings, levels
  flags: Record<string, boolean>;     // panel and feature unlocks
  upgrades: Record<string, number>;   // id -> times bought
  choices: Record<string, string>;    // choice point id -> option id
  eventsSeen: Record<string, string>; // event id -> option id
  stats: Record<string, Decimal>;     // lifetime counters used by triggers
  systems: Record<string, unknown>;   // per-module state, typed by each module
  log: LogEntry[];                    // last 50 console lines
}
```

### 2.2 MetaState (persists across runs)

```ts
interface MetaState {
  version: number;
  prestige: Record<string, { currency: number; perks: Record<string, number> }>;
  achievements: Record<string, Record<string, number>>; // packId -> id -> unix time earned
  runsFinished: Record<string, number>;
}
```

### 2.3 Settings

```ts
interface Settings {
  reducedMotion: boolean;       // defaults to the OS preference
  particles: 'off' | 'low' | 'high';
  numberFormat: 'short' | 'scientific' | 'words';
  sceneFps: 30 | 60;
  confirmBigSpends: boolean;
  sound: boolean;               // effects
  music: boolean;
  muted: boolean;               // silences both, keeps the two choices
}
```

### 2.4 Storage keys

| Key | Contents |
|---|---|
| `idleclips.save.clips.v1` | GameState for IdleClips |
| `idleclips.save.verdant.v1` | GameState for Verdant Protocol |
| `idleclips.meta.v1` | MetaState |
| `idleclips.settings.v1` | Settings |

Saves are JSON with Decimals written as strings. Export is the same JSON, compressed with
`lz-string` and base64 encoded. Each save carries `version`; `save/migrate.ts` holds one
function per version step. Autosave runs every 15 s and on `visibilitychange` to hidden.

## 3. Authentication & Authorization

None. Single-player, local only.

## 4. Environment Variables

| Variable | Description | Required |
|---|---|---|
| `VITE_BASE` | Base path for assets. `/idleclips/` on GitHub Pages, `/` locally. | No (defaults to `./`) |
| `VITE_DEBUG` | `1` shows the debug panel (speed x1/x10/x100, grant resources, jump to act) | No |

No secrets exist in this project.

## 5. Third-Party Integrations

None at runtime. Build-time dependencies only:

| Package | Use |
|---|---|
| `break_infinity.js` | Decimal arithmetic |
| `zustand` | UI store |
| `motion` | UI animation |
| `lz-string` | Save export |
| `@fontsource/chakra-petch`, `@fontsource/inter`, `@fontsource/jetbrains-mono` | Fonts |

## 6. Performance & Scalability Considerations

| Concern | Budget | Approach |
|---|---|---|
| Engine step | Under 1 ms per 50 ms step | No allocation in hot paths; modules skip when their flag is off |
| UI updates | 10 Hz | Snapshot diffing; components subscribe to single values |
| Number tickers | 60 fps | Tickers interpolate in rAF between snapshots, writing `textContent` directly |
| Scene | 60 fps desktop, 30 fps touch | Particle caps (off 0, low 150, high 600); canvas scaled to device pixel ratio up to 2 |
| Hidden tab | Near zero | Scenes stop on `visibilitychange`; the engine keeps stepping from a 1 s timer |
| Bundle | Under 250 KB gzipped | Each GamePack and its scenes are lazy-loaded by route |

## 7. Security Considerations

- No network calls, no user content, no cookies.
- Save import is parsed with a schema check and rejected if any field has the wrong type.
  Imported strings are never used as HTML.
- A strict Content Security Policy meta tag: `default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:`.

## 8. Testing Strategy

| Layer | Approach | Tools |
|---|---|---|
| Unit tests | Every formula in `balance.ts` against hand-computed values from the design docs; cost curves; save round trip; migrations | Vitest |
| Content tests | Every upgrade id is unique; every `visible` reference points at a real id; every upgrade is reachable; counts match the docs (66 and 63 upgrades, 8 events each, 32 and 28 achievements) | Vitest |
| Simulation | Headless run with a scripted policy; asserts the checkpoints in each GAME_DESIGN §12 | Vitest, `npm run sim:clips`, `npm run sim:verdant` |
| Determinism | Same seed and actions produce the same state hash | Vitest |
| E2E tests | Launcher loads; each game makes its first unit on click; buy a machine; reload restores the save; export and import round trip | Playwright |
| Manual QA | Debug panel at x100 through all three acts and both endings, per game, on desktop Chrome, Safari and a phone | |

## 9. Deployment Plan

1. `main` is protected by CI: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.
2. On push to `main`, a GitHub Actions workflow builds with `VITE_BASE=/idleclips/` and
   publishes `dist/` with `actions/deploy-pages`.
3. The site is served at `https://spencertownley-sys.github.io/idleclips/`.
4. A custom domain can be added later by putting a `CNAME` file in `public/` and pointing
   DNS at GitHub Pages.

Repository Pages setting required once: Settings > Pages > Source: GitHub Actions.
