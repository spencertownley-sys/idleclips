# IdleClips — API Design

There is no HTTP API. This project is a static site with local saves. This document defines
the internal contracts that take an HTTP API's place: the engine's public surface, the
GamePack schema that both games implement, the event bus, and the save format.

## 1. Overview

| Contract | Consumer | File |
|---|---|---|
| Engine API | UI shell, simulator, tests | `src/engine/index.ts` |
| GamePack schema | `src/games/clips/pack.ts`, `src/games/verdant/pack.ts` | `src/engine/types.ts` |
| Event bus | Toasts, scenes, achievements UI | `src/engine/bus.ts` |
| Save format | `localStorage`, export/import | `src/engine/save/` |

Conventions: ids are `snake_case` strings with a pack prefix for content (`u_` and `v_`
upgrades, `e_` and `ve_` events, `a_` and `va_` achievements, `f_` and `vf_` failsafes).
All amounts are `Decimal`. All times are seconds.

## 2. Authentication

None.

## 3. Engine API

```ts
function createEngine(pack: GamePack, opts?: { seed?: number; save?: SaveFile; meta?: MetaState }): Engine;

interface Engine {
  // lifecycle
  start(): void;                       // begin the real-time loop
  stop(): void;
  step(dt: number): void;              // advance manually (simulator, tests)
  setSpeed(multiplier: 1 | 10 | 100): void;   // debug only

  // reading
  getState(): Readonly<GameState>;     // live reference, for scenes
  snapshot(): Snapshot;                // plain values for React, built at 10 Hz
  subscribe(fn: (s: Snapshot) => void): () => void;
  on<E extends keyof EngineEvents>(type: E, fn: (payload: EngineEvents[E]) => void): () => void;

  // acting
  dispatch(action: Action): ActionResult;

  // persistence
  serialize(): SaveFile;
  exportString(): string;
  importString(text: string): ImportResult;
  wipe(): void;
}

type ActionResult = { ok: true } | { ok: false; reason: 'cannot_afford' | 'locked' | 'invalid' | 'maxed' };
```

### 3.1 Actions

Every player input is one of these. The simulator uses the same list.

| Action | Payload | Effect |
|---|---|---|
| `click` | `{ target: string }` | Primary button for the current act (bend, germinate) |
| `buy` | `{ id: string; amount: 1 \| 10 \| 100 \| 'max' }` | Buy a generator, building or level |
| `recycle` | `{ id: string }` | Refund all buildings of one type |
| `setValue` | `{ id: string; value: number }` | Sliders and steppers: price, share dial, hive slider |
| `toggle` | `{ id: string; on: boolean }` | Auto-buyer, auto-tournament |
| `buyUpgrade` | `{ id: string }` | Buy a research node |
| `choose` | `{ pointId: string; optionId: string }` | Directive, biome boon, story event, ending |
| `allocate` | `{ stat: string; delta: 1 \| -1 }` | Cores/memory, probe stats |
| `minigame` | `{ game: 'market' \| 'tournament' \| 'resonance'; op: string; args?: unknown }` | Deposit, withdraw, set risk, pick strategy, run, pulse |
| `prestigeBuy` | `{ perkId: string }` | Spend prestige currency |
| `debug` | `{ op: string; args?: unknown }` | Only when `VITE_DEBUG=1` |

### 3.2 Snapshot

The snapshot is what React renders. It contains display-ready values so components do no
game math.

```ts
interface Snapshot {
  act: number;
  time: number;
  resources: Record<string, { amount: string; rate: string; cap?: string; visible: boolean }>;
  buyables: Record<string, { owned: number; cost: Cost[]; affordable: boolean; visible: boolean; output: string }>;
  upgrades: Record<string, { state: 'hidden' | 'locked' | 'available' | 'affordable' | 'owned'; cost: Cost[]; timesBought: number }>;
  panels: Record<string, boolean>;
  values: Record<string, number>;           // sliders, percentages, meters
  pending: { choice?: ChoicePrompt; event?: EventPrompt };
  minigames: Record<string, unknown>;
  log: LogEntry[];
}
```

## 4. GamePack Schema

```ts
interface GamePack {
  id: 'clips' | 'verdant';
  title: string;
  tagline: string;
  theme: ThemeTokens;                 // see UI_UX_NOTES §2
  balance: Record<string, unknown>;   // every tunable number

  resources: ResourceDef[];
  buyables: BuyableDef[];
  upgrades: UpgradeDef[];
  failsafes: UpgradeDef[];
  choicePoints: ChoicePointDef[];     // directives or biome boons
  events: StoryEventDef[];
  achievements: AchievementDef[];
  prestige: PrestigeDef;
  acts: ActDef[];

  systems: SystemModule[];            // engine modules plus pack-specific ones, in step order
  initialState(meta: MetaState): GameState;
}
```

### 4.1 ResourceDef

```ts
interface ResourceDef {
  id: string;
  name: string;
  icon: string;                       // key into the pack's icon set
  acts: number[];                     // acts where it is shown
  format?: 'int' | 'money' | 'percent';
}
```

### 4.2 BuyableDef

```ts
interface BuyableDef {
  id: string;
  name: string;
  description: string;
  panel: string;
  cost(owned: number, s: GameState): Cost[];
  visible(s: GameState): boolean;
  bulk?: boolean;                     // shows x10, x100, max
  refundable?: boolean;               // shows Recycle All
}
type Cost = { resource: string; amount: Decimal };
```

### 4.3 UpgradeDef

```ts
interface UpgradeDef {
  id: string;
  n: number;                          // number in the design doc table
  name: string;
  description: string;                // one line shown on the node
  branch: string;                     // research map lane
  requires?: string[];                // drawn as edges on the map
  visible(s: GameState): boolean;
  cost(timesBought: number, s: GameState): Cost[];
  maxBuys?: number;                   // default 1
  apply(s: GameState): void;
}
```

### 4.4 ChoicePointDef

```ts
interface ChoicePointDef {
  id: string;
  title: string;
  trigger(s: GameState): boolean;
  options: { id: string; name: string; description: string; apply(s: GameState): void }[];
}
```

### 4.5 StoryEventDef

```ts
interface StoryEventDef {
  id: string;
  trigger(s: GameState): boolean;
  art: string;                        // key of an SVG scene component
  title: string;
  body: string;                       // 40 to 80 words
  options: { id: string; label: string; result: string; apply(s: GameState): void }[];
}
```

### 4.6 AchievementDef

```ts
interface AchievementDef {
  id: string;
  name: string;
  description: string;
  hidden?: boolean;
  check(s: GameState, meta: MetaState): boolean;
}
```

### 4.7 SystemModule

```ts
interface SystemModule {
  id: string;
  init(s: GameState): void;                        // create systems[id]
  step(s: GameState, dt: number, ctx: StepContext): void;
  handle?(s: GameState, action: Action, ctx: StepContext): ActionResult | undefined;
  snapshot?(s: GameState, out: Snapshot): void;
}
interface StepContext { rng: Rng; bus: Bus; pack: GamePack; meta: MetaState }
```

Shared modules exported by the engine: `generators`, `supply`, `compute`, `upgrades`,
`choices`, `chain`, `power`, `swarm`, `probes`, `battles`, `market`, `tournament`,
`resonance`, `events`, `achievements`, `prestige`, `goals`, `opportunities`, `flavor`. Each
takes a config object so a pack can rename resources and set constants.

Three of them shape pacing and feedback without touching balance:

- `goals`: an ordered list of `GoalDef { id, acts, text, unit, progress(s) -> [have, need],
  done(s) }`. The first unfinished goal of the current act is published as
  `snapshot.minigames.goals` (`GoalView`). Read-only.
- `opportunities`: optional timed challenges, `OpportunityDef { id, title, text, acts,
  available?, kind: 'pace' | 'count', counter: { stat | resource }, factor, minimum?,
  duration, reward(s, target) -> { resource, amount, text } }`, published as
  `snapshot.minigames.opportunities` (`OpportunityView`) and `texts['opportunities.key']`.
  It keeps its own PRNG state in its slice, so it never advances `GameState.seed`.
- `flavor`: ambient log lines per act and one-off milestone lines. It writes only the log and
  its own flags, and has its own PRNG state like `opportunities`.

Offline progress lives outside the loop: `offlineSeconds(savedAt, now)` and
`catchUp(engine, pack, seconds, { onProgress, yieldNow })` in `src/engine/offline.ts` play
back time away (capped at 4 hours) and return an `OfflineSummary` for the welcome-back card.

## 5. Event Bus

| Event | Payload | Typical listener |
|---|---|---|
| `produced` | `{ resource, amount, source }` | Scene particles, number pop-ups |
| `bought` | `{ id, amount }` | Scene spawns a machine; button pulse |
| `upgradeBought` | `{ id }` | Research map animation, toast |
| `unlocked` | `{ panel }` | Panel reveal animation |
| `actChanged` | `{ from, to }` | Full-screen transition |
| `choiceOffered` | `{ pointId }` | Opens the choice modal |
| `eventOffered` | `{ eventId }` | Opens the story card |
| `achievement` | `{ id }` | Toast, trophy icon badge |
| `log` | `{ text, tone }` | Console strip |
| `battle` | `{ phase: 'start' \| 'round' \| 'end', data }` | Battle strip |
| `saved` | `{ at }` | Save indicator |
| `error` | `{ message }` | Error toast |

## 6. Save Format

```json
{
  "format": "idleclips-save",
  "version": 1,
  "packId": "clips",
  "savedAt": 1795000000,
  "state": { "...": "GameState with Decimals as strings" }
}
```

### 6.1 Import results

| Code | Meaning |
|---|---|
| `ok` | Loaded |
| `not_a_save` | Text did not decode to the expected format |
| `wrong_game` | Save belongs to the other pack |
| `too_new` | Save version is newer than this build |
| `corrupt` | Schema check failed |

### 6.2 Migration

`migrate(save)` applies `migrations[v]` for each version from `save.version` up to the
current one. A migration is a pure function from the old JSON to the new JSON. Never
delete a migration.

## 7. Error Format

Engine functions do not throw during play. Actions return `ActionResult`. Unexpected
exceptions inside a step are caught by the loop, emitted as an `error` event, and the loop
continues with that module skipped for the step.

## 8. Rate Limiting and Webhooks

Not applicable.
