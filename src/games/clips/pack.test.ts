import { describe, expect, it } from 'vitest';
import { D } from '../../engine/decimal';
import { createEngine } from '../../engine';
import { hashState } from '../../engine/save/serialize';
import { runSim } from '../../engine/sim/run';
import { res } from '../../engine/state';
import type { GameState } from '../../engine/types';
import { B } from './balance';
import { clipsPack } from './pack';
import { clipsCheckpoints, clipsPolicy } from './sim';

const act1 = clipsPack.upgrades.filter((u) => u.n <= 42);

describe('IdleClips content (Act 1)', () => {
  it('has upgrades 1 to 42 with unique ids and a cost row each', () => {
    expect(act1.map((u) => u.n)).toEqual(Array.from({ length: 42 }, (_, i) => i + 1));
    expect(new Set(clipsPack.upgrades.map((u) => u.id)).size).toBe(clipsPack.upgrades.length);
    for (const u of act1) expect(B.upgradeCosts[u.id], u.id).toBeDefined();
  });

  it('only references real ids in requires, branches, art and panels', () => {
    const ids = new Set(clipsPack.upgrades.map((u) => u.id));
    const branches = new Set(clipsPack.branches.map((b) => b.id));
    for (const u of clipsPack.upgrades) {
      expect(branches.has(u.branch), `${u.id} branch`).toBe(true);
      for (const r of u.requires ?? []) expect(ids.has(r), `${u.id} requires ${r}`).toBe(true);
    }
    const buyables = new Set([...clipsPack.buyables.map((b) => b.id), 'spool']);
    const resources = new Set(clipsPack.resources.map((r) => r.id));
    for (const p of clipsPack.panels) {
      for (const w of p.widgets) {
        if (w.kind === 'buy') expect(buyables.has(w.id), `${p.id} buy ${w.id}`).toBe(true);
        if (w.kind === 'stat')
          expect(resources.has(w.resource), `${p.id} stat ${w.resource}`).toBe(true);
      }
    }
    for (const table of [
      B.benderMult,
      B.pressMult,
      B.spoolMult,
      B.adEffect,
      B.demandMult,
      B.trustGain,
    ]) {
      for (const id of Object.keys(table)) expect(ids.has(id), id).toBe(true);
    }
  });

  it('has the four failsafes ids from the design doc that Act 1 needs', () => {
    expect(clipsPack.failsafes.map((f) => f.id)).toEqual(['f_advance', 'f_rebalance', 'f_rewind']);
  });

  it('story events have two options and 40 to 80 words', () => {
    for (const e of clipsPack.events) {
      const words = e.body.trim().split(/\s+/).length;
      expect(words, e.id).toBeGreaterThanOrEqual(40);
      expect(words, e.id).toBeLessThanOrEqual(80);
      expect(e.options.map((o) => o.id)).toEqual(['a', 'b']);
    }
  });

  it('upgrade trust gains add up to the doc totals', () => {
    const { u_cure, u_accord, u_cooling, u_small_mercy } = B.trustGain;
    expect(u_cure + u_accord + u_cooling + u_small_mercy).toBe(57);
  });
});

describe('IdleClips Act 1 play', () => {
  it('Sing Them to Sleep ends the act and resets the shop', () => {
    const engine = createEngine(clipsPack, { seed: 3 });
    const s = engine.getState() as GameState;
    s.resources.clips = D(5000);
    engine.step(0.5);
    for (const id of ['u_lullaby', 'u_chorus_drones']) s.upgrades[id] = 1;
    s.resources.trust = D(100);
    s.resources.cash = D(999);
    s.resources.wire = D(0);
    s.counts.autobender = 50;
    s.counts.megapress = 5;
    // Answer the directive prompts that trust 100 triggers.
    for (let i = 0; i < 12; i++) {
      engine.step(0.3);
      const choice = engine.snapshot().pending.choice;
      const event = engine.snapshot().pending.event;
      if (choice)
        engine.dispatch({
          type: 'choose',
          pointId: choice.pointId,
          optionId: choice.options[0].id,
        });
      if (event) engine.dispatch({ type: 'choose', pointId: event.eventId, optionId: 'a' });
    }
    s.resources.stock = D(1234);
    const changes: number[] = [];
    engine.on('actChanged', (e) => changes.push(e.to));
    expect(engine.snapshot().upgrades.u_release.state).toBe('affordable');
    expect(engine.dispatch({ type: 'buyUpgrade', id: 'u_release' })).toEqual({ ok: true });
    expect(changes).toEqual([2]);
    expect(s.act).toBe(2);
    expect(res(s, 'trust').toNumber()).toBe(0);
    expect(res(s, 'cash').toNumber()).toBe(0);
    expect(res(s, 'spare').toNumber()).toBe(1234);
    expect(s.counts.autobender).toBe(0);
    expect(s.counts.megapress).toBe(0);
    expect(engine.dispatch({ type: 'click', target: 'bend' }).ok).toBe(false);
  });

  it('Rewind restarts the run when cycles fall to -10,000', () => {
    const engine = createEngine(clipsPack, { seed: 3 });
    const s = engine.getState() as GameState;
    s.resources.clips = D(9000);
    s.resources.cycles = D(-10000);
    expect(engine.snapshot().upgrades.f_rewind.state).toBe('affordable');
    const resets: string[] = [];
    engine.on('reset', (e) => resets.push(e.reason));
    engine.dispatch({ type: 'buyUpgrade', id: 'f_rewind' });
    expect(resets).toEqual(['restart']);
    expect(res(engine.getState(), 'clips').toNumber()).toBe(0);
  });

  it('a scripted player can finish Act 1, deterministically', { timeout: 120_000 }, () => {
    const checkpoints = clipsCheckpoints.filter((c) =>
      ['bender', 'compute', 'press', 'act1'].includes(c.id),
    );
    const result = runSim(clipsPack, clipsPolicy(), checkpoints, { seed: 1, maxSeconds: 4 * 3600 });
    expect(result.errors).toEqual([]);
    expect(result.times.act1).not.toBeNull();
    const again = runSim(clipsPack, clipsPolicy(), checkpoints, { seed: 1, maxSeconds: 4 * 3600 });
    expect(again.times).toEqual(result.times);
  });

  it('a mid-game save reloads to the identical state', () => {
    const a = createEngine(clipsPack, { seed: 9, debug: true });
    a.dispatch({ type: 'debug', op: 'grant', args: { resource: 'cash', amount: 500 } });
    for (let i = 0; i < 30; i++) a.dispatch({ type: 'click', target: 'bend' });
    a.step(20);
    a.dispatch({ type: 'buy', id: 'autobender', amount: 10 });
    a.step(60);
    const b = createEngine(clipsPack, { save: JSON.parse(JSON.stringify(a.serialize())) });
    expect(hashState(b.getState())).toBe(hashState(a.getState()));
    a.step(120);
    b.step(120);
    expect(hashState(b.getState())).toBe(hashState(a.getState()));
  });
});
