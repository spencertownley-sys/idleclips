import { describe, expect, it } from 'vitest';
import { D } from './decimal';
import { createEngine } from './index';
import { createSeededRng } from './rng';
import { decodeExport, hashState, MAX_IMPORT_CHARS } from './save/serialize';
import { migrate } from './save/migrate';
import { memoryStorage, readMeta, saveKey } from './save/storage';
import { emptyMeta, SAVE_VERSION } from './state';
import { makeTestPack } from './testing/testPack';
import type { Action, SaveFile, SystemModule } from './types';

function script(engine: ReturnType<typeof createEngine>, actions: [number, Action][]) {
  let t = 0;
  for (const [at, action] of actions) {
    engine.step(at - t);
    t = at;
    engine.dispatch(action);
  }
}

const ACTIONS: [number, Action][] = [
  ...Array.from({ length: 12 }, (_, i): [number, Action] => [
    i * 0.1,
    { type: 'click', target: 'go' },
  ]),
  [2, { type: 'buy', id: 'machine', amount: 1 }],
  [30, { type: 'buy', id: 'machine', amount: 1 }],
  [90, { type: 'buy', id: 'machine', amount: 'max' }],
  [200, { type: 'click', target: 'go' }],
];

describe('engine', () => {
  it('steps in fixed increments', () => {
    const engine = createEngine(makeTestPack(), { seed: 1 });
    engine.step(1);
    expect(engine.getState().time).toBeCloseTo(1, 9);
    engine.step(0.04);
    expect(engine.getState().time).toBeCloseTo(1, 9);
    engine.step(0.02);
    expect(engine.getState().time).toBeCloseTo(1.05, 9);
  });

  it('is deterministic: same seed and actions give the same state hash', () => {
    const a = createEngine(makeTestPack(), { seed: 99 });
    const b = createEngine(makeTestPack(), { seed: 99 });
    script(a, ACTIONS);
    script(b, ACTIONS);
    expect(hashState(a.getState())).toBe(hashState(b.getState()));
    expect(a.getState().resources.noise.gt(0)).toBe(true);

    const c = createEngine(makeTestPack(), { seed: 100 });
    script(c, ACTIONS);
    expect(hashState(c.getState())).not.toBe(hashState(a.getState()));
  });

  it('does not depend on how elapsed time is sliced', () => {
    const a = createEngine(makeTestPack(), { seed: 5 });
    const b = createEngine(makeTestPack(), { seed: 5 });
    a.step(20);
    for (let i = 0; i < 400; i++) b.step(0.05);
    expect(hashState(a.getState())).toBe(hashState(b.getState()));
  });

  it('reveals buyables and panels once, with a log line', () => {
    const engine = createEngine(makeTestPack(), { seed: 1 });
    const unlocked: string[] = [];
    engine.on('unlocked', (p) => unlocked.push(p.panel));
    expect(engine.dispatch({ type: 'buy', id: 'machine', amount: 1 })).toEqual({
      ok: false,
      reason: 'locked',
    });
    for (let i = 0; i < 10; i++) engine.dispatch({ type: 'click', target: 'go' });
    expect(unlocked).toEqual(['main']);
    expect(engine.snapshot().buyables.machine.visible).toBe(true);
    expect(engine.snapshot().log.map((l) => l.text)).toContain('Main panel online');
    expect(engine.dispatch({ type: 'buy', id: 'machine', amount: 1 })).toEqual({ ok: true });
    expect(engine.getState().resources.units.toNumber()).toBe(0);
    expect(engine.dispatch({ type: 'buy', id: 'machine', amount: 1 })).toEqual({
      ok: false,
      reason: 'cannot_afford',
    });
  });

  it('buys in bulk and recycles for a full refund', () => {
    const engine = createEngine(makeTestPack(), { seed: 1, debug: true });
    engine.dispatch({ type: 'debug', op: 'grant', args: { resource: 'units', amount: 1000 } });
    expect(engine.dispatch({ type: 'setValue', id: 'bulk.main', value: 10 })).toEqual({ ok: true });
    expect(engine.snapshot().buyables.machine.amount).toBe(10);
    engine.dispatch({ type: 'buy', id: 'machine', amount: 'max' });
    const owned = engine.getState().counts.machine;
    expect(owned).toBe(9); // 10 * (1.5^9 - 1) / 0.5 = 748.9
    engine.dispatch({ type: 'recycle', id: 'machine' });
    expect(engine.getState().counts.machine).toBe(0);
    expect(engine.getState().resources.units.toNumber()).toBeCloseTo(1000, 6);
  });

  it('snapshots contain no Decimal objects', () => {
    const engine = createEngine(makeTestPack(), { seed: 1 });
    engine.step(1);
    const snap = engine.snapshot();
    expect(JSON.parse(JSON.stringify(snap))).toEqual(snap);
    expect(typeof snap.resources.units.amount).toBe('string');
  });

  it('keeps running when one module throws', () => {
    const bad: SystemModule = {
      id: 'bad',
      init() {},
      step() {
        throw new Error('boom');
      },
    };
    const engine = createEngine(makeTestPack([bad]), { seed: 1 });
    const errors: string[] = [];
    engine.on('error', (e) => errors.push(e.message));
    engine.step(1);
    expect(errors.length).toBe(20);
    expect(errors[0]).toContain('boom');
    expect(engine.getState().time).toBeCloseTo(1, 9);
  });

  it('refuses debug actions unless enabled', () => {
    const engine = createEngine(makeTestPack(), { seed: 1 });
    expect(
      engine.dispatch({ type: 'debug', op: 'grant', args: { resource: 'units', amount: 5 } }),
    ).toEqual({ ok: false, reason: 'locked' });
  });
});

describe('saves', () => {
  it('round-trips through serialize and a new engine', () => {
    const a = createEngine(makeTestPack(), { seed: 7 });
    script(a, ACTIONS);
    const save = JSON.parse(JSON.stringify(a.serialize())) as SaveFile;
    const b = createEngine(makeTestPack(), { save });
    expect(hashState(b.getState())).toBe(hashState(a.getState()));
    a.step(50);
    b.step(50);
    expect(hashState(b.getState())).toBe(hashState(a.getState()));
  });

  it('writes Decimals as strings', () => {
    const engine = createEngine(makeTestPack(), { seed: 7 });
    engine.getState().resources.units = D('1e55');
    const save = engine.serialize();
    expect(save.format).toBe('idleclips-save');
    expect(save.version).toBe(SAVE_VERSION);
    expect((save.state.resources as Record<string, string>).units).toBe('1e+55');
    const again = createEngine(makeTestPack(), { save });
    expect(again.getState().resources.units.eq('1e55')).toBe(true);
  });

  it('exports and imports compressed text', () => {
    const a = createEngine(makeTestPack(), { seed: 7 });
    script(a, ACTIONS);
    const text = a.exportString();
    expect(text.startsWith('{')).toBe(false);
    const b = createEngine(makeTestPack(), { seed: 1 });
    expect(b.importString(text)).toEqual({ code: 'ok' });
    expect(hashState(b.getState())).toBe(hashState(a.getState()));
  });

  it('rejects bad imports with the right code and never throws', () => {
    const engine = createEngine(makeTestPack(), { seed: 7 });
    const before = hashState(engine.getState());
    const good = engine.serialize();
    const withState = (patch: Record<string, unknown>) =>
      JSON.stringify({ ...good, state: { ...good.state, ...patch } });

    expect(engine.importString('')).toEqual({ code: 'not_a_save' });
    expect(engine.importString('hello there')).toEqual({ code: 'not_a_save' });
    expect(engine.importString('{"format":"other"}')).toEqual({ code: 'not_a_save' });
    expect(engine.importString('x'.repeat(MAX_IMPORT_CHARS + 1))).toEqual({ code: 'not_a_save' });
    expect(engine.importString(JSON.stringify({ ...good, packId: 'verdant' }))).toEqual({
      code: 'wrong_game',
    });
    expect(engine.importString(JSON.stringify({ ...good, version: SAVE_VERSION + 1 }))).toEqual({
      code: 'too_new',
    });
    expect(engine.importString(withState({ resources: { units: 12 } }))).toEqual({
      code: 'corrupt',
    });
    expect(engine.importString(withState({ resources: { units: '<b>1</b>' } }))).toEqual({
      code: 'corrupt',
    });
    expect(engine.importString(withState({ counts: { machine: 'many' } }))).toEqual({
      code: 'corrupt',
    });
    expect(engine.importString(withState({ act: 9 }))).toEqual({ code: 'corrupt' });
    expect(engine.importString(withState({ log: 'nope' }))).toEqual({ code: 'corrupt' });
    expect(engine.importString(JSON.stringify({ ...good, state: 5 }))).toEqual({ code: 'corrupt' });
    expect(hashState(engine.getState())).toBe(before);
  });

  it('migrates a version 0 save', () => {
    const engine = createEngine(makeTestPack(), { seed: 7 });
    const v1 = engine.serialize();
    const old = { ...v1.state, version: 0 } as Record<string, unknown>;
    delete old.eventsSeen;
    delete old.systems;
    const v0: SaveFile = { ...v1, version: 0, state: old };
    expect(migrate(v0).version).toBe(1);
    const loaded = createEngine(makeTestPack(), { seed: 1 });
    expect(loaded.importString(JSON.stringify(v0))).toEqual({ code: 'ok' });
    expect(loaded.getState().version).toBe(SAVE_VERSION);
  });

  it('autosaves to storage and wipes only its own save', () => {
    const storage = memoryStorage();
    storage.setItem(saveKey('verdant'), '{"keep":true}');
    const meta = emptyMeta();
    meta.prestige.clips = { currency: 2, perks: {} };
    const engine = createEngine(makeTestPack(), { seed: 7, storage, meta });
    const saved: number[] = [];
    engine.on('saved', (e) => saved.push(e.at));
    engine.save();
    expect(saved.length).toBe(1);
    expect(decodeExport(storage.getItem(saveKey('clips')) ?? '')).toMatchObject({
      packId: 'clips',
    });
    engine.wipe();
    expect(storage.getItem(saveKey('clips'))).toBeNull();
    expect(storage.getItem(saveKey('verdant'))).toBe('{"keep":true}');
    expect(readMeta(storage).prestige.clips.currency).toBe(2);
  });
});

describe('rng', () => {
  it('is reproducible and roughly uniform', () => {
    const a = createSeededRng(42);
    const b = createSeededRng(42);
    const xs = Array.from({ length: 2000 }, () => a.next());
    expect(xs).toEqual(Array.from({ length: 2000 }, () => b.next()));
    const mean = xs.reduce((p, c) => p + c, 0) / xs.length;
    expect(mean).toBeGreaterThan(0.47);
    expect(mean).toBeLessThan(0.53);
    expect(xs.every((x) => x >= 0 && x < 1)).toBe(true);
    const ints = Array.from({ length: 500 }, () => a.int(1, 10));
    expect(Math.min(...ints)).toBe(1);
    expect(Math.max(...ints)).toBe(10);
  });
});
