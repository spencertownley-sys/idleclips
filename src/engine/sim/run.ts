import { formatDuration } from '../decimal';
import { createEngine } from '../index';
import { emptyMeta } from '../state';
import type { GamePack, GameState, MetaState } from '../types';
import type { Checkpoint, Policy } from './policy';

export interface SimOptions {
  seed?: number;
  /** Give up after this many simulated seconds. */
  maxSeconds: number;
  meta?: MetaState;
  /** Stop as soon as this checkpoint is reached. Defaults to the last one. */
  stopAt?: string;
  onProgress?(line: string): void;
  /** Prints a diagnostic line every `every` simulated seconds. */
  trace?: { every: number; line(s: Readonly<GameState>): string };
}

export interface SimResult {
  /** Seconds at which each checkpoint was reached, or null. */
  times: Record<string, number | null>;
  /** Seconds simulated. */
  elapsed: number;
  /** Longest stretch, in seconds, during which nothing new became available to buy. */
  longestQuiet: number;
  /** Errors emitted by the engine during the run. */
  errors: string[];
  passed: boolean;
}

/** Plays a pack headlessly with a scripted policy and records checkpoint times. */
export function runSim(
  pack: GamePack,
  policy: Policy,
  checkpoints: Checkpoint[],
  opts: SimOptions,
): SimResult {
  const engine = createEngine(pack, { seed: opts.seed ?? 1, meta: opts.meta ?? emptyMeta() });
  const times: Record<string, number | null> = {};
  for (const c of checkpoints) times[c.id] = null;
  const errors: string[] = [];
  engine.on('error', (e) => {
    if (errors.length < 20) errors.push(e.message);
  });

  const stopAt = opts.stopAt ?? checkpoints[checkpoints.length - 1]?.id;
  let lastNew = 0;
  let longestQuiet = 0;
  let known = 0;
  let playTime = 0;
  let nextTrace = 0;

  while (playTime < opts.maxSeconds) {
    const snap = engine.snapshot();
    // "Something new to buy": a buyable or research node that was not visible before.
    let visible = 0;
    for (const id in snap.buyables) if (snap.buyables[id].visible) visible++;
    for (const id in snap.upgrades) {
      const st = snap.upgrades[id].state;
      if (st !== 'hidden' && st !== 'locked') visible++;
    }
    if (visible > known) {
      longestQuiet = Math.max(longestQuiet, playTime - lastNew);
      lastNew = playTime;
      known = visible;
    }
    policy.act(engine, snap);
    engine.step(policy.interval);
    playTime = engine.getState().time;

    const state = engine.getState();
    if (opts.trace && playTime >= nextTrace) {
      nextTrace += opts.trace.every;
      opts.onProgress?.(`${formatDuration(playTime).padStart(8)}  ${opts.trace.line(state)}`);
    }
    let done = false;
    for (const c of checkpoints) {
      if (times[c.id] === null && c.reached(state)) {
        times[c.id] = playTime;
        opts.onProgress?.(`${formatDuration(playTime).padStart(8)}  ${c.label}`);
        if (c.id === stopAt) done = true;
      }
    }
    if (done) break;
  }
  longestQuiet = Math.max(longestQuiet, playTime - lastNew);

  const passed = checkpoints.every((c) => {
    const t = times[c.id];
    return t !== null && t >= c.min && t <= c.max;
  });
  return { times, elapsed: playTime, longestQuiet, errors, passed };
}

/** A printable table of checkpoint results against their bands. */
export function formatReport(checkpoints: Checkpoint[], result: SimResult): string {
  const lines = checkpoints.map((c) => {
    const t = result.times[c.id];
    const band = `${formatDuration(c.min)} to ${formatDuration(c.max)}`;
    const verdict = t === null ? 'NOT REACHED' : t < c.min ? 'EARLY' : t > c.max ? 'LATE' : 'ok';
    return `${c.label.padEnd(22)} ${(t === null ? '-' : formatDuration(t)).padStart(8)}   target ${band.padEnd(18)} ${verdict}`;
  });
  lines.push(`Longest stretch with nothing new to buy: ${formatDuration(result.longestQuiet)}`);
  if (result.errors.length) lines.push(`Engine errors: ${result.errors.join(' | ')}`);
  return lines.join('\n');
}
