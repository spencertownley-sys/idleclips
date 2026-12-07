import { D } from './decimal';
import type { Engine, GamePack } from './types';

/** No catch-up for short absences: the live loop's own 60 s cap covers those. */
export const OFFLINE_MIN_SECONDS = 60;
/** At most this much time away is played back. */
export const OFFLINE_CAP_SECONDS = 4 * 3600;
/** A headline that stands still this long at the end of the playback counts as stalled. */
const STALL_SECONDS = 300;
/** Game seconds simulated between yields to the page (about 20-40 ms of work). */
const CHUNK_SECONDS = 120;

export interface OfflineGain {
  resource: string;
  name: string;
  before: string;
  after: string;
}

/** What happened while the player was away. */
export interface OfflineSummary {
  /** Seconds away, and how many of them were played back. */
  away: number;
  played: number;
  capped: boolean;
  gains: OfflineGain[];
  achievements: string[];
  actFrom: number;
  actTo: number;
  /** Stopped early because a story event or choice is waiting for the player. */
  waiting: boolean;
  /**
   * Seconds into the playback when the headline resource last grew, when it then stood still for
   * the rest (something ran out); null when it kept growing.
   */
  stalledAt: number | null;
}

/** Seconds since the save was written, or 0 when it is too short to bother with. */
export function offlineSeconds(savedAt: number, nowSeconds: number): number {
  const away = nowSeconds - savedAt;
  return away >= OFFLINE_MIN_SECONDS && Number.isFinite(away) ? away : 0;
}

/**
 * Plays back time away in chunks, yielding between them so the page stays responsive. Runs before
 * the real-time loop starts. Story events still pause the game, so playback stops at one.
 */
export async function catchUp(
  engine: Engine,
  pack: GamePack,
  away: number,
  opts: { onProgress?(fraction: number): void; yieldNow?(): Promise<void> } = {},
): Promise<OfflineSummary> {
  const target = Math.min(away, OFFLINE_CAP_SECONDS);
  const before = engine.snapshot();
  const earnedBefore = new Set(Object.keys(engine.getMeta().achievements[pack.id] ?? {}));
  let played = 0;
  let waiting = false;
  // Track when the act's headline resource last grew, to explain a stall.
  const headline = () => {
    const snap = engine.snapshot();
    const id = pack.acts.find((a) => a.id === snap.act)?.headline ?? '';
    return snap.resources[id]?.amount ?? '0';
  };
  let lastValue = headline();
  let lastGrew = 0;
  while (played < target) {
    if (engine.snapshot().paused) {
      waiting = true;
      break;
    }
    const chunk = Math.min(CHUNK_SECONDS, target - played);
    engine.step(chunk);
    played += chunk;
    const value = headline();
    if (D(value).gt(D(lastValue))) lastGrew = played;
    lastValue = value;
    opts.onProgress?.(played / target);
    if (opts.yieldNow) await opts.yieldNow();
  }
  if (!waiting && engine.snapshot().paused) waiting = true;
  const after = engine.snapshot();
  const gains: OfflineGain[] = [];
  for (const def of pack.resources) {
    const a = after.resources[def.id];
    const b = before.resources[def.id];
    if (!a?.visible || !b) continue;
    if (!D(a.amount).gt(D(b.amount))) continue;
    gains.push({ resource: def.id, name: def.name, before: b.amount, after: a.amount });
  }
  const earned = Object.keys(engine.getMeta().achievements[pack.id] ?? {}).filter(
    (id) => !earnedBefore.has(id),
  );
  return {
    away,
    played,
    capped: away > OFFLINE_CAP_SECONDS,
    gains: gains.slice(0, 6),
    achievements: earned
      .map((id) => pack.achievements.find((a) => a.id === id)?.name ?? id)
      .slice(0, 8),
    actFrom: before.act,
    actTo: after.act,
    waiting,
    stalledAt: played - lastGrew >= STALL_SECONDS ? lastGrew : null,
  };
}
