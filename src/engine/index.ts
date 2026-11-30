import { buyBuyable, recycleBuyable, snapshotBuyables, visFlag } from './buyables';
import { createBus } from './bus';
import { D } from './decimal';
import { browserEnv, createAccumulator, createDriver, STEP, type LoopEnv } from './loop';
import { createRng, mulberry32 } from './rng';
import {
  decodeExport,
  encodeExport,
  loadSaveObject,
  toSaveFile,
  type LoadResult,
} from './save/serialize';
import { clearSave, writeMeta, writeSave } from './save/storage';
import { addRes, core, emptyMeta, isPaused, pushLog, setFlag } from './state';
import type {
  Action,
  ActionResult,
  Engine,
  EngineOptions,
  GamePack,
  GameState,
  ImportResult,
  LogEntry,
  MetaState,
  Snapshot,
  StepContext,
} from './types';

export * from './types';
export { STEP } from './loop';

const AUTOSAVE_SECONDS = 15;
const SNAPSHOT_SECONDS = 0.1;

const INVALID: ActionResult = { ok: false, reason: 'invalid' };
const OK: ActionResult = { ok: true };

export function createEngine(pack: GamePack, opts: EngineOptions & { env?: LoopEnv } = {}): Engine {
  const now = opts.now ?? (() => Date.now());
  const meta: MetaState = opts.meta ?? emptyMeta();
  const bus = createBus();
  const storage = opts.storage;
  let state: GameState;
  let lastAct = 1;
  let speed = 1;

  const ctx: StepContext = {
    rng: createRng(
      () => state.seed,
      (v) => {
        state.seed = v;
      },
    ),
    bus,
    pack,
    meta,
    now: () => Math.floor(now() / 1000),
  };

  const buyableById = new Map(pack.buyables.map((b) => [b.id, b]));

  function adopt(next: GameState): void {
    state = next;
    core(state);
    for (const m of pack.systems) m.init(state);
    lastAct = state.act;
    reveal(true);
  }

  function freshState(seed?: number): GameState {
    const s = pack.initialState(meta);
    if (seed !== undefined) s.seed = seed | 0;
    return s;
  }

  /** Sticky reveals: buyables and panels stay visible once their condition has been true. */
  function reveal(silent = false): void {
    for (const b of pack.buyables) {
      const flag = visFlag(b.id);
      if (!state.flags[flag] && b.visible(state)) state.flags[flag] = true;
    }
    for (const p of pack.panels) {
      const flag = `panel.${p.id}`;
      if (state.flags[flag] || !p.acts.includes(state.act) || !p.visible(state)) continue;
      setFlag(state, flag);
      if (silent) continue;
      bus.emit('unlocked', { panel: p.id });
      if (p.log) pushLog(state, bus, p.log, 'good');
    }
  }

  function afterChange(): void {
    if (core(state).restart) {
      const seed = mulberry32(state.seed).state;
      adopt(freshState(seed));
      bus.emit('reset', { reason: 'restart' });
      dirty = true;
      save();
      return;
    }
    if (state.act !== lastAct) {
      const from = lastAct;
      lastAct = state.act;
      bus.emit('actChanged', { from, to: state.act });
    }
  }

  function fixedStep(dt: number): void {
    if (isPaused(state)) return;
    state.time += dt;
    for (const m of pack.systems) {
      try {
        m.step(state, dt, ctx);
      } catch (err) {
        bus.emit('error', {
          message: `${m.id}: ${err instanceof Error ? err.message : String(err)}`,
        });
      }
    }
    reveal();
    afterChange();
  }

  /* ----------------------------------------------------------- snapshots */

  const subscribers = new Set<(s: Snapshot) => void>();
  let dirty = true;
  let logCache: { key: string; entries: LogEntry[] } = { key: '', entries: [] };

  function logSnapshot(): LogEntry[] {
    const last = state.log[state.log.length - 1];
    const key = `${state.log.length}:${last ? `${last.t}:${last.text}` : ''}`;
    if (key !== logCache.key) logCache = { key, entries: state.log.map((l) => ({ ...l })) };
    return logCache.entries;
  }

  function snapshot(): Snapshot {
    const out: Snapshot = {
      act: state.act,
      time: state.time,
      paused: isPaused(state),
      resources: {},
      buyables: {},
      upgrades: {},
      panels: { ...state.flags },
      values: {},
      texts: {},
      pending: {},
      minigames: {},
      choices: { ...state.choices },
      achievements: { ...(meta.achievements[pack.id] ?? {}) },
      prestige: {
        currency: meta.prestige[pack.id]?.currency ?? 0,
        perks: { ...(meta.prestige[pack.id]?.perks ?? {}) },
      },
      log: logSnapshot(),
    };
    for (const r of pack.resources) {
      out.resources[r.id] = {
        amount: (state.resources[r.id] ?? D(0)).toString(),
        rate: '0',
        visible: r.acts.includes(state.act),
      };
    }
    for (const p of pack.panels) if (p.hidden?.(state)) out.panels[`panel.${p.id}`] = false;
    snapshotBuyables(state, pack.buyables, out);
    const bulk = core(state).bulk;
    for (const panel of Object.keys(bulk)) out.values[`bulk.${panel}`] = bulk[panel];
    for (const m of pack.systems) {
      try {
        m.snapshot?.(state, out, ctx);
      } catch (err) {
        bus.emit('error', {
          message: `${m.id}: ${err instanceof Error ? err.message : String(err)}`,
        });
      }
    }
    return out;
  }

  function publish(): void {
    dirty = false;
    if (subscribers.size === 0) return;
    const snap = snapshot();
    for (const fn of [...subscribers]) fn(snap);
  }

  /* -------------------------------------------------------------- actions */

  function coreHandle(action: Action): ActionResult {
    switch (action.type) {
      case 'buy': {
        const def = buyableById.get(action.id);
        if (!def) return INVALID;
        const r = buyBuyable(state, def, action.amount);
        if (r.ok && r.bought) bus.emit('bought', { id: def.id, amount: r.bought });
        return r.ok ? OK : r;
      }
      case 'recycle': {
        const def = buyableById.get(action.id);
        return def ? recycleBuyable(state, def) : INVALID;
      }
      case 'setValue': {
        if (!action.id.startsWith('bulk.')) return INVALID;
        if (![1, 10, 100, -1].includes(action.value)) return INVALID;
        core(state).bulk[action.id.slice(5)] = action.value;
        return OK;
      }
      case 'debug': {
        if (action.op === 'grant') {
          const args = action.args as { resource?: unknown; amount?: unknown } | undefined;
          if (typeof args?.resource !== 'string') return INVALID;
          if (typeof args.amount !== 'number' && typeof args.amount !== 'string') return INVALID;
          addRes(state, args.resource, D(args.amount));
          return OK;
        }
        return INVALID;
      }
      default:
        return INVALID;
    }
  }

  function dispatch(action: Action): ActionResult {
    if (action.type === 'debug' && !opts.debug) return { ok: false, reason: 'locked' };
    if (isPaused(state) && action.type !== 'choose' && action.type !== 'debug') {
      return { ok: false, reason: 'locked' };
    }
    let result: ActionResult | undefined;
    try {
      for (const m of pack.systems) {
        result = m.handle?.(state, action, ctx);
        if (result) break;
      }
      result ??= coreHandle(action);
    } catch (err) {
      bus.emit('error', { message: err instanceof Error ? err.message : String(err) });
      result = INVALID;
    }
    if (result.ok) {
      reveal();
      afterChange();
      dirty = true;
    }
    return result;
  }

  /* ---------------------------------------------------------- persistence */

  function serialize() {
    return toSaveFile(state, Math.floor(now() / 1000));
  }

  function save(): void {
    if (!storage) return;
    const file = serialize();
    const ok = writeSave(storage, file) && writeMeta(storage, meta);
    if (ok) bus.emit('saved', { at: file.savedAt });
    else
      bus.emit('error', { message: 'Could not write the save. Storage may be full or blocked.' });
  }

  bus.on('achievement', () => {
    if (storage) writeMeta(storage, meta);
  });
  bus.on('metaChanged', () => {
    if (storage) writeMeta(storage, meta);
    dirty = true;
  });

  function importString(text: string): ImportResult {
    const raw = decodeExport(text);
    if (raw === null) return { code: 'not_a_save' };
    let loaded: LoadResult;
    try {
      loaded = loadSaveObject(raw, pack.id);
    } catch {
      return { code: 'corrupt' };
    }
    if (loaded.code !== 'ok') return { code: loaded.code };
    adopt(loaded.state);
    bus.emit('reset', { reason: 'import' });
    dirty = true;
    save();
    publish();
    return { code: 'ok' };
  }

  /* ------------------------------------------------------- real-time loop */

  const realtime = createAccumulator(fixedStep);
  const manual = createAccumulator(fixedStep, { maxCatchup: Number.POSITIVE_INFINITY });
  let sinceSave = 0;
  let sinceSnapshot = 0;
  const driver = createDriver((elapsed) => {
    // The catch-up cap applies to real time, so debug speed cannot multiply a backlog further.
    const capped = Math.min(Math.max(elapsed, 0), 60);
    realtime.advance(capped * speed);
    sinceSave += capped;
    sinceSnapshot += capped;
    if (sinceSave >= AUTOSAVE_SECONDS) {
      sinceSave = 0;
      save();
    }
    if (dirty || sinceSnapshot >= SNAPSHOT_SECONDS) {
      sinceSnapshot = 0;
      publish();
    }
  }, opts.env ?? browserEnv());

  /* ----------------------------------------------------------------- boot */

  let initial: GameState | undefined;
  if (opts.save) {
    const loaded = loadSaveObject(opts.save, pack.id);
    if (loaded.code === 'ok') initial = loaded.state;
  }
  state = initial ?? freshState(opts.seed ?? now() & 0x7fffffff);
  adopt(state);

  return {
    pack,
    start: () => driver.start(),
    stop: () => driver.stop(),
    step(dt) {
      manual.advance(dt);
    },
    setSpeed(multiplier) {
      speed = multiplier;
    },
    getState: () => state,
    getMeta: () => meta,
    snapshot,
    subscribe(fn) {
      subscribers.add(fn);
      return () => {
        subscribers.delete(fn);
      };
    },
    on: (type, fn) => bus.on(type, fn),
    dispatch,
    serialize,
    save,
    exportString: () => encodeExport(serialize()),
    importString,
    wipe() {
      clearSave(storage, pack.id);
      adopt(freshState(now() & 0x7fffffff));
      bus.emit('reset', { reason: 'wipe' });
      dirty = true;
      publish();
    },
  };
}

/** Number of fixed steps in `seconds` of simulated time. */
export function stepsIn(seconds: number): number {
  return Math.round(seconds / STEP);
}
