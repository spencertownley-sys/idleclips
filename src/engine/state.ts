import { D, Decimal, ZERO, type DecimalSource } from './decimal';
import type { Bus, Cost, GameState, LogTone, MetaState, PackId, SnapCost } from './types';

/** Current save schema version. Bump with every state shape change and add a migration. */
export const SAVE_VERSION = 1;
export const META_VERSION = 1;
export const LOG_LIMIT = 50;

export function emptyState(packId: PackId, seed = 1): GameState {
  return {
    packId,
    version: SAVE_VERSION,
    seed,
    time: 0,
    act: 1,
    resources: {},
    counts: {},
    flags: {},
    upgrades: {},
    choices: {},
    eventsSeen: {},
    stats: {},
    systems: {},
    log: [],
  };
}

export function emptyMeta(): MetaState {
  return { version: META_VERSION, prestige: {}, achievements: {}, runsFinished: {} };
}

export function res(s: GameState, id: string): Decimal {
  return s.resources[id] ?? ZERO;
}

export function setRes(s: GameState, id: string, value: DecimalSource): void {
  s.resources[id] = D(value);
}

export function addRes(s: GameState, id: string, amount: DecimalSource): void {
  s.resources[id] = res(s, id).add(amount);
}

export function stat(s: GameState, id: string): Decimal {
  return s.stats[id] ?? ZERO;
}

export function addStat(s: GameState, id: string, amount: DecimalSource): void {
  s.stats[id] = stat(s, id).add(amount);
}

export function count(s: GameState, id: string): number {
  return s.counts[id] ?? 0;
}

export function owns(s: GameState, upgradeId: string): boolean {
  return (s.upgrades[upgradeId] ?? 0) > 0;
}

export function timesBought(s: GameState, upgradeId: string): number {
  return s.upgrades[upgradeId] ?? 0;
}

export function canAfford(s: GameState, costs: Cost[]): boolean {
  for (const c of costs) if (res(s, c.resource).lt(c.amount)) return false;
  return true;
}

export function pay(s: GameState, costs: Cost[]): void {
  for (const c of costs) s.resources[c.resource] = res(s, c.resource).sub(c.amount);
}

/** 0..1: how far the scarcest resource has been saved toward `costs`. */
export function costProgress(s: GameState, costs: Cost[]): number {
  let progress = 1;
  for (const c of costs) {
    if (c.amount.lte(0)) continue;
    const have = res(s, c.resource);
    const p = have.lte(0) ? 0 : Math.min(1, have.div(c.amount).toNumber());
    if (p < progress) progress = p;
  }
  return progress;
}

export function snapCosts(costs: Cost[]): SnapCost[] {
  return costs.map((c) => ({ resource: c.resource, amount: c.amount.toString() }));
}

export function cost(resource: string, amount: DecimalSource): Cost {
  return { resource, amount: D(amount) };
}

export function pushLog(s: GameState, bus: Bus | undefined, text: string, tone: LogTone = 'info') {
  s.log.push({ t: s.time, text, tone });
  if (s.log.length > LOG_LIMIT) s.log.splice(0, s.log.length - LOG_LIMIT);
  bus?.emit('log', { text, tone });
}

/** Typed access to a module's slice of `systems`, creating it from `init` when missing. */
export function sys<T extends object>(s: GameState, id: string, init: () => T): T {
  let slice = s.systems[id] as T | undefined;
  if (!slice) {
    slice = init();
    s.systems[id] = slice;
  } else {
    // Fill fields added since the save was written.
    const defaults = init() as Record<string, unknown>;
    const target = slice as Record<string, unknown>;
    for (const key of Object.keys(defaults)) {
      if (target[key] === undefined) target[key] = defaults[key];
    }
  }
  return slice;
}

/** Read-only access to a module slice that `init` has already created. */
export function sysOf<T extends object>(s: GameState, id: string): T {
  return s.systems[id] as T;
}

/* ------------------------------------------------- core slice (prompts etc.) */

export interface CoreSlice {
  /** A prompt that pauses the engine until the player answers. */
  pending: { kind: 'choice' | 'event' | 'finale'; id: string } | null;
  /** Bulk selection per panel: 1, 10, 100, or -1 for max. */
  bulk: Record<string, number>;
  /** Set by content to ask the engine for a fresh run after the current action. */
  restart: boolean;
}

export const CORE = 'core';

export function core(s: GameState): CoreSlice {
  return sys<CoreSlice>(s, CORE, () => ({ pending: null, bulk: {}, restart: false }));
}

export function isPaused(s: GameState): boolean {
  return core(s).pending !== null;
}

export function requestRestart(s: GameState): void {
  core(s).restart = true;
}

/** Sets a sticky flag. Returns true when it was newly set. */
export function setFlag(s: GameState, id: string): boolean {
  if (s.flags[id]) return false;
  s.flags[id] = true;
  return true;
}

export function prestigeLevel(meta: MetaState, packId: string, perkId: string): number {
  return meta.prestige[packId]?.perks[perkId] ?? 0;
}
