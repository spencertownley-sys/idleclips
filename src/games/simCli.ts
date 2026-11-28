import { formatReport, runSim } from '../engine/sim/run';
import type { Checkpoint, Policy } from '../engine/sim/policy';
import type { GamePack, GameState } from '../engine/types';
import { clipsPack } from './clips/pack';
import { clipsCheckpoints, clipsPolicy, clipsTrace } from './clips/sim';
import { verdantPack } from './verdant/pack';
import { verdantCheckpoints, verdantPolicy, verdantTrace } from './verdant/sim';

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

/** `npm run sim:<pack> [-- --until <checkpoint>] [--seed N] [--trace seconds]`. Exit code 0 when every band passes. */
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
  const policy = entry.policy();
  const result = runSim(entry.pack, policy, checkpoints, {
    seed: Number(flag('--seed') ?? 1),
    maxSeconds: (last?.max ?? 3600) * 1.5,
    onProgress: (line) => console.log(line),
    logPurchases: args.includes('--purchases'),
    trace: flag('--trace') ? { every: Number(flag('--trace')), line: entry.trace } : undefined,
  });
  console.log('');
  console.log(formatReport(checkpoints, result));
  const extra = until ? undefined : policy.report?.();
  if (extra) for (const line of extra.lines) console.log(line);
  const passed = result.passed && (extra?.passed ?? true);
  console.log(
    `Simulated ${Math.round(result.elapsed)} s in ${((Date.now() - started) / 1000).toFixed(1)} s.`,
  );
  console.log(passed ? 'PASS' : 'FAIL');
  return passed ? 0 : 1;
}
