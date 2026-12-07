import { describe, expect, it } from 'vitest';
import { createEngine } from './index';
import { catchUp, OFFLINE_CAP_SECONDS, offlineSeconds } from './offline';
import { core, res } from './state';
import { makeTestPack } from './testing/testPack';
import type { GameState } from './types';

describe('offline progress', () => {
  it('ignores short absences and measures longer ones', () => {
    expect(offlineSeconds(1000, 1030)).toBe(0);
    expect(offlineSeconds(1000, 1000 + 3600)).toBe(3600);
    expect(offlineSeconds(1000, 900)).toBe(0);
  });

  it('plays back time away, reports what grew, and caps long breaks', async () => {
    const pack = makeTestPack();
    const engine = createEngine(pack, { seed: 5 });
    const s = engine.getState() as GameState;
    s.counts.machine = 3;
    let progressCalls = 0;
    const summary = await catchUp(engine, pack, OFFLINE_CAP_SECONDS + 7200, {
      onProgress: () => progressCalls++,
    });
    expect(summary.capped).toBe(true);
    expect(summary.played).toBe(OFFLINE_CAP_SECONDS);
    expect(res(s, 'units').toNumber()).toBeCloseTo(3 * OFFLINE_CAP_SECONDS, -1);
    expect(summary.gains.map((g) => g.resource)).toContain('units');
    expect(summary.waiting).toBe(false);
    expect(progressCalls).toBeGreaterThan(10);
  });

  it('stops at a story event, which still needs the player', async () => {
    const pack = makeTestPack();
    const engine = createEngine(pack, { seed: 5 });
    const s = engine.getState() as GameState;
    core(s).pending = { kind: 'event', id: 'anything' };
    const summary = await catchUp(engine, pack, 3600);
    expect(summary.waiting).toBe(true);
    expect(summary.played).toBe(0);
  });
});
