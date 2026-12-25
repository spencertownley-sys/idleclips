import { describe, expect, it } from 'vitest';
import { D } from '../../engine/decimal';
import { createEngine } from '../../engine';
import { hashState } from '../../engine/save/serialize';
import { runSim } from '../../engine/sim/run';
import { res } from '../../engine/state';
import type { GameState } from '../../engine/types';
import { B } from './balance';
import { clipsArt } from './art';
import { clipsIcons } from './icons';
import { clipsBundle } from './index';
import { clipsPack } from './pack';
import { clipsCheckpoints, clipsPolicy } from './sim';

describe('IdleClips content', () => {
  it('has 66 upgrades numbered 1 to 66 with unique ids and a cost row each', () => {
    expect(clipsPack.upgrades.map((u) => u.n)).toEqual(Array.from({ length: 66 }, (_, i) => i + 1));
    const all = [...clipsPack.upgrades, ...clipsPack.failsafes, ...(clipsPack.epilogue ?? [])];
    expect(new Set(all.map((u) => u.id)).size).toBe(all.length);
    for (const u of clipsPack.upgrades) expect(B.upgradeCosts[u.id], u.id).toBeDefined();
    expect(Object.keys(B.upgradeCosts).sort()).toEqual(clipsPack.upgrades.map((u) => u.id).sort());
  });

  it('has 8 events, 32 achievements, 5 directive tiers and 5 failsafes', () => {
    expect(clipsPack.events.map((e) => e.id)).toEqual([
      'e_first_day',
      'e_night_shift',
      'e_auditor',
      'e_rival',
      'e_last_question',
      'e_quiet_cities',
      'e_first_schism',
      'e_half',
    ]);
    expect(clipsPack.achievements).toHaveLength(32);
    expect(new Set(clipsPack.achievements.map((a) => a.id)).size).toBe(32);
    expect(clipsPack.achievements.filter((a) => a.hidden).map((a) => a.id)).toEqual([
      'a_bust',
      'a_out_of_phase',
      'a_brownout',
      'a_tangled',
      'a_no_gift',
    ]);
    expect(clipsPack.choicePoints).toHaveLength(5);
    expect(clipsPack.failsafes.map((f) => f.id)).toEqual([
      'f_advance',
      'f_core_dump',
      'f_regroup',
      'f_rebalance',
      'f_rewind',
    ]);
    expect(clipsPack.prestige.perks.map((p) => p.id)).toEqual([
      'echoDemand',
      'echoInsight',
      'echoHead',
      'echoTrust',
      'echoFourth',
      'echoSight',
    ]);
  });

  it('only references real ids in requires, branches, art keys and panels', () => {
    const all = [...clipsPack.upgrades, ...(clipsPack.epilogue ?? [])];
    const ids = new Set(all.map((u) => u.id));
    const branches = new Set(clipsPack.branches.map((b) => b.id));
    for (const u of all) {
      expect(branches.has(u.branch), `${u.id} branch`).toBe(true);
      for (const r of u.requires ?? []) expect(ids.has(r), `${u.id} requires ${r}`).toBe(true);
    }
    const buyables = new Set([
      ...clipsPack.buyables.map((b) => b.id),
      'spool',
      'amuse',
      'align',
      'seeder',
      'ptrust',
      'pcap',
      'picket',
    ]);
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
      B.foundryMult,
      B.droneMult,
    ]) {
      for (const id of Object.keys(table)) expect(ids.has(id), id).toBe(true);
    }
    for (const e of clipsPack.events) expect(Object.keys(clipsArt), e.id).toContain(e.art);
    for (const r of clipsPack.resources) expect(Object.keys(clipsIcons), r.id).toContain(r.icon);
    for (const act of clipsPack.acts)
      expect(Object.keys(clipsBundle.scenes), act.name).toContain(act.scene);
  });

  it('every upgrade is reachable: its prerequisites form a chain back to a root', () => {
    const byId = new Map(clipsPack.upgrades.map((u) => [u.id, u]));
    const reach = (id: string, seen = new Set<string>()): boolean => {
      if (seen.has(id)) return false;
      seen.add(id);
      const u = byId.get(id);
      return !!u && (u.requires ?? []).every((r) => reach(r, new Set(seen)));
    };
    for (const u of clipsPack.upgrades) expect(reach(u.id), u.id).toBe(true);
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
    s.resources.clips = D(9000);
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
    expect(res(s, 'spare').toNumber()).toBe(B.planet.startSpare);
    expect(res(s, 'matter').toNumber()).toBe(6e27);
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

  it('the scripted player is deterministic through Act 1', { timeout: 120_000 }, () => {
    const checkpoints = clipsCheckpoints.filter((c) =>
      ['bender', 'compute', 'press', 'act1'].includes(c.id),
    );
    const result = runSim(clipsPack, clipsPolicy(), checkpoints, { seed: 7, maxSeconds: 4 * 3600 });
    const again = runSim(clipsPack, clipsPolicy(), checkpoints, { seed: 7, maxSeconds: 4 * 3600 });
    expect(result.times.act1).not.toBeNull();
    expect(again.times).toEqual(result.times);
  });

  it('simulation lands inside every GAME_DESIGN §12 band', { timeout: 300_000 }, () => {
    const result = runSim(clipsPack, clipsPolicy(), clipsCheckpoints, {
      seed: 1,
      maxSeconds: 9 * 3600,
    });
    expect(result.errors).toEqual([]);
    for (const c of clipsCheckpoints) {
      const t = result.times[c.id];
      expect(t, c.label).not.toBeNull();
      expect(t as number, c.label).toBeGreaterThanOrEqual(c.min);
      expect(t as number, c.label).toBeLessThanOrEqual(c.max);
    }
    // PRD: longest stretch with nothing to buy stays under 8 minutes.
    expect(result.longestQuiet).toBeLessThan(8 * 60);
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
