import type Decimal from 'break_infinity.js';
import type { ThemeTokens } from './theme';

export type { ThemeTokens };

/* ------------------------------------------------------------------ state */

export type PackId = 'clips' | 'verdant';
export type LogTone = 'info' | 'good' | 'warn' | 'story';

export interface LogEntry {
  t: number;
  text: string;
  tone: LogTone;
}

export interface GameState {
  packId: PackId;
  version: number; // save schema version
  seed: number; // PRNG state
  time: number; // seconds of simulated play this run
  act: 1 | 2 | 3 | 4; // 4 = ending
  resources: Record<string, Decimal>;
  counts: Record<string, number>; // buildings, levels
  flags: Record<string, boolean>; // panel and feature unlocks
  upgrades: Record<string, number>; // id -> times bought
  choices: Record<string, string>; // choice point id -> option id
  eventsSeen: Record<string, string>; // event id -> option id
  stats: Record<string, Decimal>; // lifetime counters used by triggers
  systems: Record<string, unknown>; // per-module state (JSON-plain values only)
  log: LogEntry[]; // last 50 console lines
}

export interface MetaState {
  version: number;
  prestige: Record<string, { currency: number; perks: Record<string, number> }>;
  achievements: Record<string, Record<string, number>>; // packId -> id -> unix time earned
  runsFinished: Record<string, number>;
}

export interface Settings {
  reducedMotion: boolean; // defaults to the OS preference
  particles: 'off' | 'low' | 'high';
  numberFormat: 'short' | 'scientific' | 'words';
  sceneFps: 30 | 60;
  confirmBigSpends: boolean;
  /** Sound effects and music; `muted` silences both without losing the two choices. */
  sound: boolean;
  music: boolean;
  muted: boolean;
}

/* ---------------------------------------------------------------- actions */

export type BuyAmount = 1 | 10 | 100 | 'max';

export type Action =
  | { type: 'click'; target: string }
  | { type: 'buy'; id: string; amount: BuyAmount }
  | { type: 'recycle'; id: string }
  | { type: 'setValue'; id: string; value: number }
  | { type: 'toggle'; id: string; on: boolean }
  | { type: 'buyUpgrade'; id: string }
  | { type: 'choose'; pointId: string; optionId: string }
  | { type: 'allocate'; stat: string; delta: 1 | -1 }
  | { type: 'minigame'; game: 'market' | 'tournament' | 'resonance'; op: string; args?: unknown }
  | { type: 'prestigeBuy'; perkId: string }
  | { type: 'debug'; op: string; args?: unknown };

export type ActionResult =
  { ok: true } | { ok: false; reason: 'cannot_afford' | 'locked' | 'invalid' | 'maxed' };

/* --------------------------------------------------------------- snapshot */

export type Cost = { resource: string; amount: Decimal };
/** A cost as carried by snapshots: plain strings, never Decimal objects. */
export type SnapCost = { resource: string; amount: string };

export interface ChoicePrompt {
  pointId: string;
  title: string;
  options: { id: string; name: string; description: string }[];
}

export interface EventPrompt {
  eventId: string;
  art: string;
  title: string;
  body: string;
  options: { id: string; label: string; result: string }[];
}

/** Shown when a run ends: credits, then a fresh run. */
export interface FinalePrompt {
  ending: string;
  /** Key of an illustration in the bundle's art set. */
  art?: string;
  title: string;
  lines: string[];
  reward: string;
}

export type UpgradeViewState = 'hidden' | 'locked' | 'available' | 'affordable' | 'owned';

export interface Snapshot {
  act: number;
  time: number;
  paused: boolean;
  resources: Record<string, { amount: string; rate: string; cap?: string; visible: boolean }>;
  buyables: Record<
    string,
    {
      owned: number;
      /** How many the current bulk selection would buy (at least 1). */
      amount: number;
      cost: SnapCost[];
      affordable: boolean;
      /** 0..1 saved toward the cost. */
      progress: number;
      visible: boolean;
      output: string;
    }
  >;
  upgrades: Record<
    string,
    { state: UpgradeViewState; cost: SnapCost[]; timesBought: number; progress: number }
  >;
  panels: Record<string, boolean>;
  values: Record<string, number>; // sliders, percentages, meters
  /** Short display strings that are not plain numbers (labels chosen by systems). */
  texts: Record<string, string>;
  pending: { choice?: ChoicePrompt; event?: EventPrompt; finale?: FinalePrompt };
  minigames: Record<string, unknown>;
  choices: Record<string, string>;
  achievements: Record<string, number>;
  prestige: { currency: number; perks: Record<string, number> };
  log: LogEntry[];
}

/* -------------------------------------------------------------- game pack */

export interface ResourceDef {
  id: string;
  name: string;
  icon: string; // key into the pack's icon set
  acts: number[]; // acts where it is shown
  format?: 'int' | 'money' | 'percent';
  unit?: string;
  /** Spending more than half of this asks for confirmation when the setting is on. */
  precious?: boolean;
}

export interface BuyableDef {
  id: string;
  name: string;
  description: string;
  panel: string;
  cost(owned: number, s: GameState): Cost[];
  visible(s: GameState): boolean;
  bulk?: boolean; // shows x10, x100, max
  refundable?: boolean; // shows Recycle All
  /** Closed-form total for buying `n` more. Falls back to a capped loop over `cost`. */
  bulkCost?(owned: number, n: number, s: GameState): Cost[];
  /** Closed-form count affordable right now. Falls back to a capped loop over `cost`. */
  maxAffordable?(owned: number, s: GameState): number;
  /** Short output line for the button ("1.25 /s each"). */
  output?(s: GameState): string;
  /** Key in `counts` holding the owned number. Defaults to `id`. */
  countKey?: string;
  onBuy?(s: GameState, amount: number): void;
}

export interface UpgradeDef {
  id: string;
  n: number; // number in the design doc table
  name: string;
  description: string; // one line shown on the node
  branch: string; // research map lane
  requires?: string[]; // drawn as edges on the map
  /** Why the node is not available yet ("75 AutoBenders"). */
  hint?: string;
  visible(s: GameState): boolean;
  cost(timesBought: number, s: GameState): Cost[];
  maxBuys?: number; // default 1
  /** Asks for confirmation regardless of the big-spend setting (act-ending nodes). */
  confirm?: boolean;
  /** While true the node shows as locked and cannot be bought (mutually exclusive endings). */
  blocked?(s: GameState): boolean;
  apply(s: GameState): void;
}

export interface ChoiceOptionDef {
  id: string;
  name: string;
  description: string;
  apply(s: GameState): void;
}

export interface ChoicePointDef {
  id: string;
  title: string;
  trigger(s: GameState): boolean;
  options: ChoiceOptionDef[];
}

export interface StoryEventDef {
  id: string;
  trigger(s: GameState): boolean;
  art: string; // key of an SVG scene component
  title: string;
  body: string; // 40 to 80 words
  options: { id: string; label: string; result: string; apply(s: GameState): void }[];
}

export interface AchievementDef {
  id: string;
  name: string;
  description: string;
  hidden?: boolean;
  check(s: GameState, meta: MetaState): boolean;
}

export interface PrestigePerkDef {
  id: string;
  name: string;
  description: string;
  cost: number;
  maxLevel: number;
}

export interface PrestigeDef {
  currencyName: string;
  perks: PrestigePerkDef[];
}

export interface ActDef {
  id: 1 | 2 | 3 | 4;
  name: string;
  /** Resource shown large in the top bar. */
  headline: string;
  /** The primary click target, if the act has one. */
  click?: { target: string; label: string };
  /** Key of the scene renderer for this act. */
  scene: string;
}

export type ValueFormat = 'number' | 'int' | 'money' | 'percent' | 'mult';

/** Declarative panel contents. The UI kit renders these; packs never ship panel components. */
export type WidgetDef = (
  | { kind: 'stat'; resource: string; label?: string }
  | { kind: 'value'; id: string; label: string; format: ValueFormat; suffix?: string }
  | { kind: 'text'; id: string; label: string }
  | {
      kind: 'stepper';
      id: string;
      label: string;
      step: number;
      min: number;
      max?: number;
      format: ValueFormat;
    }
  | {
      kind: 'slider';
      id: string;
      label: string;
      min: number;
      max: number;
      step: number;
      left: string;
      right: string;
      /** Value ids for the two projected outcomes shown under the dial. */
      outcomes?: { id: string; label: string; format: ValueFormat; suffix?: string }[];
    }
  | { kind: 'spark'; id: string; label: string }
  | { kind: 'buy'; id: string; label?: string }
  | { kind: 'bulk' }
  | { kind: 'toggle'; id: string; label: string }
  | {
      kind: 'meter';
      id: string;
      label: string;
      tone?: 'accent' | 'good' | 'danger';
      /** Resource whose amount and cap caption the bar. */
      resource?: string;
      /** Value id for fill beyond 100%. */
      overId?: string;
    }
  | { kind: 'allocate'; stat: string; label: string; hint: string; pointsId: string }
  | { kind: 'points'; id: string; label: string }
  | { kind: 'buildcard'; label: string }
  | { kind: 'minigame'; game: 'market' | 'tournament' | 'resonance' }
  | { kind: 'research' }
  | { kind: 'probes'; id?: string }
  | { kind: 'battle'; id?: string }
  | { kind: 'custom'; key: string }
) & {
  /** Only shown while this flag is set. */
  flag?: string;
  /** A plain line under the widget saying what it is. */
  caption?: string;
};

export type TabId = 'make' | 'research' | 'mind' | 'games' | 'build';

export interface PanelDef {
  id: string;
  title: string;
  tab: TabId;
  acts: number[];
  visible(s: GameState): boolean;
  /** Hides a revealed panel again (systems taken apart in an ending). */
  hidden?(s: GameState): boolean;
  /** Console line printed when the panel first appears. */
  log?: string;
  /** Directions behind the panel's "?" button: what it is first, then what to do. */
  help?: string[];
  widgets: WidgetDef[];
}

export interface SystemModule {
  id: string;
  init(s: GameState): void; // create systems[id]
  step(s: GameState, dt: number, ctx: StepContext): void;
  handle?(s: GameState, action: Action, ctx: StepContext): ActionResult | undefined;
  snapshot?(s: GameState, out: Snapshot, ctx: StepContext): void;
}

export interface GamePack {
  id: PackId;
  title: string;
  tagline: string;
  theme: ThemeTokens; // see UI_UX_NOTES §2
  balance: Record<string, unknown>; // every tunable number

  resources: ResourceDef[];
  buyables: BuyableDef[];
  upgrades: UpgradeDef[];
  failsafes: UpgradeDef[];
  /** Ending nodes: on the research map, but not counted among the upgrades. */
  epilogue?: UpgradeDef[];
  choicePoints: ChoicePointDef[]; // directives or biome boons
  events: StoryEventDef[];
  achievements: AchievementDef[];
  prestige: PrestigeDef;
  acts: ActDef[];
  panels: PanelDef[];
  /** Research map lanes, in display order. */
  branches: { id: string; name: string }[];
  /** UI strings owned by the pack (tab names, panel captions). */
  text: Record<string, string>;

  systems: SystemModule[]; // engine modules plus pack-specific ones, in step order
  initialState(meta: MetaState): GameState;
}

/* ------------------------------------------------------------- event bus */

export interface EngineEvents {
  produced: { resource: string; amount: number; source: string };
  bought: { id: string; amount: number };
  upgradeBought: { id: string };
  unlocked: { panel: string };
  actChanged: { from: number; to: number };
  choiceOffered: { pointId: string };
  eventOffered: { eventId: string };
  achievement: { id: string };
  log: { text: string; tone: LogTone };
  battle: { phase: 'start' | 'round' | 'end'; data: unknown };
  saved: { at: number };
  error: { message: string };
  /** Prestige or achievements changed and should be persisted. */
  metaChanged: { reason: string };
  /** The run was replaced (import, wipe, restart). */
  reset: { reason: string };
}

export interface Bus {
  on<E extends keyof EngineEvents>(type: E, fn: (payload: EngineEvents[E]) => void): () => void;
  emit<E extends keyof EngineEvents>(type: E, payload: EngineEvents[E]): void;
}

export interface Rng {
  /** Uniform in [0, 1). */
  next(): number;
  /** Uniform in [min, max). */
  range(min: number, max: number): number;
  /** Integer in [min, max], inclusive. */
  int(min: number, max: number): number;
  chance(p: number): boolean;
}

export interface StepContext {
  rng: Rng;
  bus: Bus;
  pack: GamePack;
  meta: MetaState;
  /** Wall clock in unix seconds. Only for timestamps that never feed back into the simulation. */
  now(): number;
}

/* ------------------------------------------------------------------ saves */

export interface SaveFile {
  format: 'idleclips-save';
  version: number;
  packId: PackId;
  savedAt: number;
  state: Record<string, unknown>; // GameState with Decimals as strings
}

export type ImportResult = { code: 'ok' | 'not_a_save' | 'wrong_game' | 'too_new' | 'corrupt' };

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/* ----------------------------------------------------------------- engine */

export interface EngineOptions {
  seed?: number;
  save?: SaveFile;
  meta?: MetaState;
  /** Where autosaves go. Omit for a purely in-memory engine (tests, simulator). */
  storage?: StorageLike;
  /** Enables the `debug` action. */
  debug?: boolean;
  /** Wall clock, injectable for tests. */
  now?: () => number;
}

export interface Engine {
  readonly pack: GamePack;
  // lifecycle
  start(): void; // begin the real-time loop
  stop(): void;
  step(dt: number): void; // advance manually (simulator, tests)
  setSpeed(multiplier: 1 | 10 | 100): void; // debug only

  // reading
  getState(): Readonly<GameState>; // live reference, for scenes
  getMeta(): Readonly<MetaState>;
  snapshot(): Snapshot; // plain values for React, built at 10 Hz
  subscribe(fn: (s: Snapshot) => void): () => void;
  on<E extends keyof EngineEvents>(type: E, fn: (payload: EngineEvents[E]) => void): () => void;

  // acting
  dispatch(action: Action): ActionResult;

  // persistence
  serialize(): SaveFile;
  save(): void;
  exportString(): string;
  importString(text: string): ImportResult;
  wipe(): void;
}
