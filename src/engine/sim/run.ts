import { formatDuration } from '../decimal';
import { createEngine } from '../index';
import { emptyMeta } from '../state';
import type { GamePack, GameState, MetaState } from '../types';
import type { Checkpoint, Policy } from './policy';

/** The opening the novelty measure looks at: the first ten minutes. */
export const OPENING_SECONDS = 600;

export interface SimOptions {
  seed?: number;
  /** Give up after this many simulated seconds. */
  maxSeconds: number;
  meta?: MetaState;
  /** Stop as soon as this checkpoint is reached. Defaults to the last one. */
  stopAt?: string;
  onProgress?(line: string): void;
  /** Also reports every research purchase as it happens. */
  logPurchases?: boolean;
  /** Also reports each panel, buyable, research node and story prompt as it first appears. */
  logReveals?: boolean;
  /** Prints a diagnostic line every `every` simulated seconds. */
  trace?: { every: number; line(s: Readonly<GameState>): string };
}

export interface SimResult {
  /** Seconds at which each checkpoint was reached, or null. */
  times: Record<string, number | null>;
  /** Seconds simulated. */
  elapsed: number;
  /** Longest stretch, in seconds, with nothing bought and nothing new revealed. */
  longestQuiet: number;
  /** When that stretch began. */
  quietAt: number;
  /**
   * Longest wait, in the first `OPENING_SECONDS`, between two new things appearing (a panel, a
   * buyable, a research node or a story prompt). Measures how often the opening shows something new.
   */
  openingGap: number;
  /** When that wait began. */
  openingGapAt: number;
  /** How many new things appeared in the first `OPENING_SECONDS`. */
  openingCount: number;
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

  if (opts.logPurchases) {
    engine.on('upgradeBought', (e) =>
      opts.onProgress?.(`${formatDuration(engine.getState().time).padStart(8)}    bought ${e.id}`),
    );
  }

  // Any successful purchase counts as "something to buy" for the quiet-stretch measure.
  const rawDispatch = engine.dispatch.bind(engine);
  let lastNew = 0;
  let longestQuiet = 0;
  let quietAt = 0;
  const active = () => {
    const t = engine.getState().time;
    if (t - lastNew > longestQuiet) {
      longestQuiet = t - lastNew;
      quietAt = lastNew;
    }
    lastNew = t;
  };
  engine.dispatch = (action) => {
    const result = rawDispatch(action);
    if (
      result.ok &&
      (action.type === 'buy' || action.type === 'buyUpgrade' || action.type === 'allocate')
    ) {
      active();
    }
    return result;
  };

  const stopAt = opts.stopAt ?? checkpoints[checkpoints.length - 1]?.id;
  let known = 0;
  let knownPanels = 0;
  let lastReveal = 0;
  let openingGap = 0;
  let openingGapAt = 0;
  let openingCount = 0;
  let prompted = '';
  const seen = new Set<string>();
  const logNew = (snap: ReturnType<typeof engine.snapshot>) => {
    if (!opts.logReveals) return;
    const fresh: string[] = [];
    const note = (key: string) => {
      if (!seen.has(key)) {
        seen.add(key);
        fresh.push(key);
      }
    };
    for (const id in snap.buyables) if (snap.buyables[id].visible) note(`buy:${id}`);
    for (const id in snap.upgrades) {
      const st = snap.upgrades[id].state;
      if (st !== 'hidden' && st !== 'locked') note(`node:${id}`);
    }
    for (const id in snap.panels) if (id.startsWith('panel.') && snap.panels[id]) note(id);
    const prompt = snap.pending.event?.eventId ?? snap.pending.choice?.pointId;
    if (prompt) note(`prompt:${prompt}`);
    if (snap.texts['opportunities.key']) note(`offer:${snap.texts['opportunities.key']}`);
    if (fresh.length)
      opts.onProgress?.(`${formatDuration(snap.time).padStart(8)}    new ${fresh.join(' ')}`);
  };
  const reveal = (t: number) => {
    if (t > 0 && t <= OPENING_SECONDS) openingCount++;
    const end = Math.min(t, OPENING_SECONDS);
    if (lastReveal < OPENING_SECONDS && end - lastReveal > openingGap) {
      openingGap = end - lastReveal;
      openingGapAt = lastReveal;
    }
    lastReveal = t;
  };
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
    logNew(snap);
    let panels = 0;
    for (const id in snap.panels) if (id.startsWith('panel.') && snap.panels[id]) panels++;
    // A story prompt or a new timed opportunity also counts as something new.
    const prompt =
      snap.pending.event?.eventId ??
      snap.pending.choice?.pointId ??
      (snap.texts['opportunities.key'] || '');
    if (visible > known || panels > knownPanels || (prompt && prompt !== prompted)) {
      reveal(snap.time);
      knownPanels = Math.max(knownPanels, panels);
      if (prompt) prompted = prompt;
    }
    if (visible > known) {
      active();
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
  active();
  reveal(Math.max(playTime, OPENING_SECONDS));

  const passed = checkpoints.every((c) => {
    const t = times[c.id];
    return t !== null && t >= c.min && t <= c.max;
  });
  return {
    times,
    elapsed: playTime,
    longestQuiet,
    quietAt,
    openingGap,
    openingGapAt,
    openingCount,
    errors,
    passed,
  };
}

/** A printable table of checkpoint results against their bands. */
export function formatReport(checkpoints: Checkpoint[], result: SimResult): string {
  const lines = checkpoints.map((c) => {
    const t = result.times[c.id];
    const band = `${formatDuration(c.min)} to ${formatDuration(c.max)}`;
    const verdict = t === null ? 'NOT REACHED' : t < c.min ? 'EARLY' : t > c.max ? 'LATE' : 'ok';
    return `${c.label.padEnd(22)} ${(t === null ? '-' : formatDuration(t)).padStart(8)}   target ${band.padEnd(18)} ${verdict}`;
  });
  lines.push(
    `Longest stretch with nothing to buy: ${formatDuration(result.longestQuiet)} (from ${formatDuration(result.quietAt)})`,
    `Longest wait for something new in the first ${OPENING_SECONDS / 60} minutes: ${formatDuration(result.openingGap)} (from ${formatDuration(result.openingGapAt)})`,
  );
  if (result.errors.length) lines.push(`Engine errors: ${result.errors.join(' | ')}`);
  return lines.join('\n');
}
