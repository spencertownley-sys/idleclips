import { formatReport, OPENING_SECONDS, runSim } from '../engine/sim/run';

/**
 * GAME_DESIGN §12, the opening: in the first ten minutes something new appears on average at least
 * every `OPENING_AVERAGE_MAX` seconds, and never more than `OPENING_GAP_MAX` seconds apart.
 */
export const OPENING_AVERAGE_MAX = 40;
export const OPENING_GAP_MAX = 90;
import type { Checkpoint, Policy } from '../engine/sim/policy';
import type { GamePack, GameState } from '../engine/types';
import { clipsPack } from './clips/pack';
import { clipsCheckpoints, clipsPolicy, clipsTrace } from './clips/sim';
import { verdantPack } from './verdant/pack';
import { verdantCheckpoints, verdantPolicy, verdantTrace } from './verdant/sim';
import { distracted } from '../engine/sim/policy';

interface SimEntry {
  pack: GamePack;
  policy(): Policy;
  checkpoints: Checkpoint[];
  trace(s: Readonly<GameState>): string;
}

const entries: Record<string, SimEntry | undefined> = {
  clips: {
    pack: clipsPack,
    policy: () => clipsPolicy(),
    checkpoints: clipsCheckpoints,
    trace: clipsTrace,
  },
  verdant: {
    pack: verdantPack,
    policy: () => verdantPolicy(),
    checkpoints: verdantCheckpoints,
    trace: verdantTrace,
  },
};

/** `npm run sim:<pack> [-- --until <checkpoint>] [--seed N] [--trace seconds] [--distracted]`. Exit code 0 when every band passes. */
export async function main(packId: string, args: string[]): Promise<number> {
  const entry = entries[packId];
  if (!entry) {
    console.error(`No simulator for "${packId}". Known: ${Object.keys(entries).join(', ')}`);
    return 1;
  }
  const flag = (name: string) => {
    const i = args.indexOf(name);
    return i >= 0 ? args[i + 1] : undefined;
  };
  const until = flag('--until');
  const checkpoints = until
    ? entry.checkpoints.slice(0, entry.checkpoints.findIndex((c) => c.id === until) + 1)
    : entry.checkpoints;
  const last = checkpoints[checkpoints.length - 1];
  const started = Date.now();
  const away = args.includes('--distracted');
  const policy = away ? distracted(entry.policy()) : entry.policy();
  const result = runSim(entry.pack, policy, checkpoints, {
    seed: Number(flag('--seed') ?? 1),
    maxSeconds: (last?.max ?? 3600) * (away ? 4 : 1.5),
    onProgress: (line) => console.log(line),
    logPurchases: args.includes('--purchases'),
    logReveals: args.includes('--reveals'),
    trace: flag('--trace') ? { every: Number(flag('--trace')), line: entry.trace } : undefined,
  });
  console.log('');
  console.log(formatReport(checkpoints, result));
  const extra = until ? undefined : policy.report?.();
  if (extra) for (const line of extra.lines) console.log(line);
  // GAME_DESIGN §12: something new at least once a minute through the first ten minutes.
  const average = OPENING_SECONDS / Math.max(1, result.openingCount);
  const openingOk =
    until !== undefined || (result.openingGap <= OPENING_GAP_MAX && average <= OPENING_AVERAGE_MAX);
  if (!until)
    console.log(
      `Opening: ${result.openingCount} new things in the first 10 minutes, one every ${Math.round(average)} s on average (target at most ${OPENING_AVERAGE_MAX} s); longest wait ${Math.round(result.openingGap)} s (target at most ${OPENING_GAP_MAX} s) ${openingOk ? 'ok' : 'LONG'}`,
    );
  const passed = result.passed && (extra?.passed ?? true) && openingOk;
  console.log(
    `Simulated ${Math.round(result.elapsed)} s in ${((Date.now() - started) / 1000).toFixed(1)} s.`,
  );
  console.log(passed ? 'PASS' : 'FAIL');
  return passed ? 0 : 1;
}
