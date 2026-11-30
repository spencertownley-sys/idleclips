import { describe, expect, it } from 'vitest';
import { createEngine } from '../../engine';
import { D } from '../../engine/decimal';
import { hashState } from '../../engine/save/serialize';
import { runSim } from '../../engine/sim/run';
import { emptyMeta, res } from '../../engine/state';
import type { GameState } from '../../engine/types';
import { verdantArt } from './art';
import { B } from './balance';
import { verdantIcons } from './icons';
import { verdantBundle } from './index';
import { verdantPack } from './pack';
import { verdantCheckpoints, verdantPolicy } from './sim';
import { SPECIES } from './species';

const P = verdantPack;

describe('Verdant content', () => {
  it('has 63 upgrades numbered 1 to 63 with unique ids and a cost row each', () => {
    expect(P.upgrades.map((u) => u.n)).toEqual(Array.from({ length: 63 }, (_, i) => i + 1));
    const all = [...P.upgrades, ...P.failsafes, ...(P.epilogue ?? [])];
    expect(new Set(all.map((u) => u.id)).size).toBe(all.length);
    expect(Object.keys(B.upgradeCosts).sort()).toEqual(P.upgrades.map((u) => u.id).sort());
    for (const u of P.upgrades) expect(u.id.startsWith('v_'), u.id).toBe(true);
  });

  it('has 8 events, 28 achievements, 12 boons, 24 species and 4 failsafes', () => {
    expect(P.events.map((e) => e.id)).toEqual([
      've_waking',
      've_first_winter',
      've_old_gardener',
      've_raiders',
      've_the_ask',
      've_first_rain',
      've_first_wild',
      've_half',
    ]);
    expect(P.achievements).toHaveLength(28);
    expect(new Set(P.achievements.map((a) => a.id)).size).toBe(28);
    expect(P.achievements.filter((a) => a.hidden).map((a) => a.id)).toEqual([
      'va_dry',
      'va_eclipse',
      'va_no_festival',
    ]);
    expect(P.choicePoints).toHaveLength(12);
    expect(new Set(P.choicePoints.flatMap((c) => c.options.map((o) => o.id))).size).toBe(24);
    expect(SPECIES).toHaveLength(24);
    expect(new Set(SPECIES.map((s) => s.id)).size).toBe(24);
    for (const shelf of ['Pioneers', 'Grasses', 'Trees', 'Flowers'])
      expect(
        SPECIES.filter((s) => s.shelf === shelf),
        shelf,
      ).toHaveLength(6);
    expect(P.failsafes.map((f) => f.id)).toEqual([
      'vf_rain',
      'vf_cutting',
      'vf_regrow',
      'vf_rewind',
    ]);
    expect(P.prestige.perks.map((p) => p.id)).toEqual([
      'heirloomNeed',
      'heirloomDreams',
      'heirloomSeedbank',
      'heirloomGoodwill',
      'heirloomThird',
      'heirloomEvergreen',
    ]);
  });

  it('only references real ids in requires, branches, art keys, icons and panels', () => {
    const all = [...P.upgrades, ...(P.epilogue ?? [])];
    const ids = new Set(all.map((u) => u.id));
    const branches = new Set(P.branches.map((b) => b.id));
    for (const u of all) {
      expect(branches.has(u.branch), `${u.id} branch`).toBe(true);
      for (const r of u.requires ?? []) expect(ids.has(r), `${u.id} requires ${r}`).toBe(true);
    }
    const buyables = new Set([
      ...P.buyables.map((b) => b.id),
      'run',
      'tend',
      'ark',
      'atrust',
      'acap',
    ]);
    const resources = new Set(P.resources.map((r) => r.id));
    for (const p of P.panels) {
      for (const w of p.widgets) {
        if (w.kind === 'buy') expect(buyables.has(w.id), `${p.id} buy ${w.id}`).toBe(true);
        if (w.kind === 'stat')
          expect(resources.has(w.resource), `${p.id} ${w.resource}`).toBe(true);
        if (w.kind === 'custom') expect(verdantBundle.custom ?? {}, w.key).toHaveProperty(w.key);
      }
    }
    for (const table of [
      B.rackMult,
      B.towerMult,
      B.runMult,
      B.beaconEffect,
      B.needMult,
      B.goodwillGain,
      B.groveMult,
      B.machineMult,
    ]) {
      for (const id of Object.keys(table)) expect(ids.has(id), id).toBe(true);
    }
    for (const e of P.events) expect(Object.keys(verdantArt), e.id).toContain(e.art);
    expect(Object.keys(verdantArt)).toEqual(expect.arrayContaining(['end_tend', 'end_wild']));
    for (const r of P.resources) expect(Object.keys(verdantIcons), r.id).toContain(r.icon);
    for (const act of P.acts)
      expect(Object.keys(verdantBundle.scenes), act.name).toContain(act.scene);
  });

  it('every upgrade is reachable: its prerequisites form a chain back to a root', () => {
    const byId = new Map(P.upgrades.map((u) => [u.id, u]));
    const reach = (id: string, seen = new Set<string>()): boolean => {
      if (seen.has(id)) return false;
      seen.add(id);
      const u = byId.get(id);
      return !!u && (u.requires ?? []).every((r) => reach(r, new Set(seen)));
    };
    for (const u of P.upgrades) expect(reach(u.id), u.id).toBe(true);
  });

  it('story events have two options and 40 to 80 words', () => {
    for (const e of P.events) {
      const words = e.body.trim().split(/\s+/).length;
      expect(words, e.id).toBeGreaterThanOrEqual(40);
      expect(words, e.id).toBeLessThanOrEqual(80);
      expect(e.options.map((o) => o.id)).toEqual(['a', 'b']);
    }
  });

  it('the four works of care add 57 goodwill', () => {
    const { v_clean_wells, v_long_truce, v_winter_stores, v_school } = B.goodwillGain;
    expect(v_clean_wells + v_long_truce + v_winter_stores + v_school).toBe(57);
  });
});

describe('Verdant play', () => {
  it('Open the Doors ends Act 1: sprouts become biomass, the racks go', () => {
    const engine = createEngine(P, { seed: 3, meta: emptyMeta() });
    const s = engine.getState() as GameState;
    for (const e of P.events) s.eventsSeen[e.id] = 'none';
    s.resources.sprouts = D(5e9);
    s.resources.goodwill = D(100);
    s.counts.rack = 40;
    s.counts.tower = 3;
    s.flags['panel.mind'] = true;
    engine.step(0.5);
    expect(engine.snapshot().upgrades.v_open_doors.state).toBe('affordable');
    expect(engine.dispatch({ type: 'buyUpgrade', id: 'v_open_doors' })).toEqual({ ok: true });
    expect(s.act).toBe(2);
    expect(res(s, 'goodwill').toNumber()).toBe(0);
    expect(res(s, 'biomass').eq(res(s, 'sprouts'))).toBe(true);
    expect(res(s, 'ice').toNumber()).toBe(6e27);
    expect(s.counts.rack).toBe(0);
    expect(engine.dispatch({ type: 'click', target: 'germinate' }).ok).toBe(false);
  });

  it('the scripted player is deterministic through Act 1', { timeout: 120_000 }, () => {
    const checkpoints = verdantCheckpoints.filter((c) =>
      ['rack', 'mind', 'library'].includes(c.id),
    );
    const a = runSim(P, verdantPolicy(), checkpoints, { seed: 7, maxSeconds: 3600 });
    const b = runSim(P, verdantPolicy(), checkpoints, { seed: 7, maxSeconds: 3600 });
    expect(a.times.library).not.toBeNull();
    expect(b.times).toEqual(a.times);
  });

  it(
    'simulation lands inside every GAME_DESIGN §12 band, dial sweep included',
    { timeout: 300_000 },
    () => {
      const policy = verdantPolicy();
      const result = runSim(P, policy, verdantCheckpoints, { seed: 1, maxSeconds: 9 * 3600 });
      expect(result.errors).toEqual([]);
      for (const c of verdantCheckpoints) {
        const t = result.times[c.id];
        expect(t, c.label).not.toBeNull();
        expect(t as number, c.label).toBeGreaterThanOrEqual(c.min);
        expect(t as number, c.label).toBeLessThanOrEqual(c.max);
      }
      expect(result.longestQuiet).toBeLessThan(8 * 60);
      expect(policy.report?.().passed).toBe(true);
    },
  );

  it('a mid-game save reloads to the identical state', () => {
    const a = createEngine(P, { seed: 9, debug: true });
    for (let i = 0; i < 30; i++) a.dispatch({ type: 'click', target: 'germinate' });
    a.step(20);
    a.dispatch({ type: 'debug', op: 'grant', args: { resource: 'supplies', amount: 500 } });
    a.dispatch({ type: 'buy', id: 'rack', amount: 10 });
    a.dispatch({ type: 'setValue', id: 'dial', value: 30 });
    a.step(200);
    const b = createEngine(P, { save: JSON.parse(JSON.stringify(a.serialize())) });
    expect(hashState(b.getState())).toBe(hashState(a.getState()));
    a.step(120);
    b.step(120);
    expect(hashState(b.getState())).toBe(hashState(a.getState()));
  });
});
