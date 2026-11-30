import { describe, expect, it } from 'vitest';
import { fibonacciThreshold } from '../costs';
import { D } from '../decimal';
import { createEngine } from '../index';
import { addRes, cost, count, emptyMeta, emptyState, owns, res } from '../state';
import { makeTestPack } from '../testing/testPack';
import type { GamePack, GameState, UpgradeDef } from '../types';
import { achievements } from './achievements';
import { choices } from './choices';
import { compute } from './compute';
import { events } from './events';
import { generators } from './generators';
import { supply } from './supply';
import { upgrades } from './upgrades';

const up = (partial: Partial<UpgradeDef> & { id: string }): UpgradeDef => ({
  n: 0,
  name: partial.id,
  description: '',
  branch: 'main',
  visible: () => true,
  cost: () => [cost('cycles', 100)],
  apply: () => undefined,
  ...partial,
});

/** A pack wired with the doc's Act 1 formulas, using neutral ids. */
function makePack(overrides: Partial<GamePack> = {}): GamePack {
  const base = makeTestPack();
  const pack: GamePack = {
    ...base,
    resources: ['made', 'stock', 'wire', 'cash', 'trust', 'cycles', 'insight'].map((id) => ({
      id,
      name: id,
      icon: id,
      acts: [1],
    })),
    buyables: [],
    panels: [],
    systems: [
      generators({
        click: {
          target: 'make',
          amount: (s) => (s.flags.five ? 5 : 1),
          input: { resource: 'wire', per: 1 },
          outputs: ['made', 'stock'],
        },
        producers: [
          {
            id: 'bender',
            count: (s) => count(s, 'bender'),
            rate: (s) => (owns(s, 'tune') ? 1.25 : 1),
            input: { resource: 'wire', per: 1 },
            outputs: ['made', 'stock'],
          },
        ],
        multiplier: (s) => (s.flags.spring ? 1.5 : 1),
      }),
      supply({
        buyId: 'lot',
        resource: 'wire',
        currency: 'cash',
        lotSize: (s) => (owns(s, 'draw') ? 1500 : 1000),
        basePrice: 20,
        baseFloor: 15,
        perLot: 0.05,
        decayPerSecond: 0.001,
        quietSeconds: 2.5,
        wobbleAmplitude: 6,
        wobblePeriod: 7,
        priceMultiplier: (s) => (s.flags.bulk ? 0.75 : 1),
        autoUnlocked: (s) => !!s.flags.auto,
      }),
      compute({
        trust: 'trust',
        cycles: 'cycles',
        insight: 'insight',
        lifetime: 'made',
        cores: 'cores',
        memory: 'memory',
        capacityPerMemory: () => 1000,
        regenPerCore: (s) => 10 * (s.flags.winter ? 1.5 : 1),
        overflowGrace: 8,
        overflowDecay: 0.05,
        insightEnabled: (s) => !!s.flags.insight,
        insightRate: (s) => {
          const c = count(s, 'cores');
          return (Math.log10(c) * c ** 1.1 + c - 1) / 4;
        },
        threshold: (i) => fibonacciThreshold(i),
        thresholdsActive: (s) => s.act === 1,
        unspent: (s) => res(s, 'trust').toNumber() - count(s, 'cores') - count(s, 'memory'),
        active: () => true,
      }),
      upgrades({ active: () => true }),
      choices(),
      events(),
      achievements(),
    ],
    initialState() {
      const s = emptyState('clips', 4242);
      s.resources.wire = D(1000);
      s.resources.trust = D(2);
      s.counts.cores = 1;
      s.counts.memory = 1;
      return s;
    },
    ...overrides,
  };
  return pack;
}

const mutable = (engine: ReturnType<typeof createEngine>) => engine.getState() as GameState;

describe('generators', () => {
  it('a click makes one unit and uses one unit of input', () => {
    const engine = createEngine(makePack(), { seed: 1 });
    const produced: number[] = [];
    engine.on('produced', (p) => produced.push(p.amount));
    expect(engine.dispatch({ type: 'click', target: 'make' })).toEqual({ ok: true });
    const s = engine.getState();
    expect(res(s, 'made').toNumber()).toBe(1);
    expect(res(s, 'stock').toNumber()).toBe(1);
    expect(res(s, 'wire').toNumber()).toBe(999);
    expect(produced).toEqual([1]);
  });

  it('a perk can make clicks worth 5, limited by input', () => {
    const engine = createEngine(makePack(), { seed: 1 });
    const s = mutable(engine);
    s.flags.five = true;
    engine.dispatch({ type: 'click', target: 'make' });
    expect(res(s, 'made').toNumber()).toBe(5);
    s.resources.wire = D(3);
    engine.dispatch({ type: 'click', target: 'make' });
    expect(res(s, 'made').toNumber()).toBe(8);
    expect(engine.dispatch({ type: 'click', target: 'make' })).toEqual({
      ok: false,
      reason: 'cannot_afford',
    });
  });

  it('producers make count x rate per second and stop without input', () => {
    const engine = createEngine(makePack(), { seed: 1 });
    const s = mutable(engine);
    s.counts.bender = 3;
    engine.step(10);
    expect(res(s, 'made').toNumber()).toBeCloseTo(30, 6);
    s.upgrades.tune = 1;
    engine.step(10);
    expect(res(s, 'made').toNumber()).toBeCloseTo(30 + 37.5, 6);
    expect(engine.snapshot().resources.made.rate).toBe('3.75');
    expect(engine.snapshot().resources.wire.rate).toBe('-3.75');
    s.resources.wire = D(2);
    engine.step(10);
    expect(res(s, 'made').toNumber()).toBeCloseTo(69.5, 6);
    expect(res(s, 'wire').toNumber()).toBe(0);
    expect(engine.snapshot().resources.made.rate).toBe('0');
  });

  it('applies the global multiplier passed through config', () => {
    const engine = createEngine(makePack(), { seed: 1 });
    const s = mutable(engine);
    s.counts.bender = 2;
    s.flags.spring = true;
    engine.step(10);
    expect(res(s, 'made').toNumber()).toBeCloseTo(30, 6);
  });
});

describe('supply', () => {
  it('prices a lot at ceil(base + 6 sin(t / 7))', () => {
    const engine = createEngine(makePack(), { seed: 1 });
    expect(engine.snapshot().values['lot.price']).toBe(20);
    engine.step(2);
    // Still inside the quiet window, so the base has not started falling.
    expect(engine.snapshot().values['lot.price']).toBe(Math.ceil(20 + 6 * Math.sin(2 / 7)));
  });

  it('adds $0.05 to the base per lot and drifts back toward $15', () => {
    const engine = createEngine(makePack(), { seed: 1 });
    const s = mutable(engine);
    s.resources.cash = D(1000);
    for (let i = 0; i < 10; i++) engine.dispatch({ type: 'buy', id: 'lot', amount: 1 });
    const slice = s.systems.supply as { base: number };
    expect(slice.base).toBeCloseTo(20.5, 9);
    expect(count(s, 'lot')).toBe(10);
    expect(res(s, 'wire').toNumber()).toBe(11000);
    // First lot costs $20; the next nine cost ceil(20.05 .. 20.45) = $21.
    expect(res(s, 'cash').toNumber()).toBe(1000 - 20 - 9 * 21);
    engine.step(2.5);
    expect(slice.base).toBeCloseTo(20.5, 9);
    engine.step(100);
    // 0.1% per second, compounded per 50 ms step.
    expect(slice.base).toBeCloseTo(20.5 * (1 - 0.001 * 0.05) ** 2000, 2);
    engine.step(1000);
    expect(slice.base).toBe(15);
  });

  it('applies price multipliers and lot upgrades', () => {
    const engine = createEngine(makePack(), { seed: 1 });
    const s = mutable(engine);
    s.flags.bulk = true;
    s.upgrades.draw = 1;
    s.resources.cash = D(15);
    expect(engine.snapshot().values['lot.price']).toBe(15);
    expect(engine.dispatch({ type: 'buy', id: 'lot', amount: 1 })).toEqual({ ok: true });
    expect(res(s, 'wire').toNumber()).toBe(2500);
    expect(engine.dispatch({ type: 'buy', id: 'lot', amount: 1 })).toEqual({
      ok: false,
      reason: 'cannot_afford',
    });
  });

  it('auto-buys at zero stock once unlocked, and can be toggled off', () => {
    const engine = createEngine(makePack(), { seed: 1 });
    const s = mutable(engine);
    s.resources.cash = D(100);
    s.resources.wire = D(0);
    engine.step(1);
    expect(res(s, 'wire').toNumber()).toBe(0);
    expect(engine.dispatch({ type: 'toggle', id: 'lot.auto', on: false })).toEqual({
      ok: false,
      reason: 'locked',
    });
    s.flags.auto = true;
    engine.step(0.05);
    expect(res(s, 'wire').toNumber()).toBe(1000);
    s.resources.wire = D(0);
    engine.dispatch({ type: 'toggle', id: 'lot.auto', on: false });
    engine.step(1);
    expect(res(s, 'wire').toNumber()).toBe(0);
  });
});

describe('compute', () => {
  it('regenerates 10 cycles per core per second up to memory x 1,000', () => {
    const engine = createEngine(makePack(), { seed: 1 });
    const s = mutable(engine);
    engine.step(10);
    expect(res(s, 'cycles').toNumber()).toBeCloseTo(100, 6);
    s.counts.cores = 4;
    engine.step(10);
    expect(res(s, 'cycles').toNumber()).toBeCloseTo(500, 6);
    engine.step(100);
    expect(res(s, 'cycles').toNumber()).toBe(1000);
    expect(engine.snapshot().resources.cycles.cap).toBe('1000');
    expect(s.flags['compute.full']).toBe(true);
  });

  it('takes a regeneration multiplier through config', () => {
    const engine = createEngine(makePack(), { seed: 1 });
    const s = mutable(engine);
    s.flags.winter = true;
    engine.step(10);
    expect(res(s, 'cycles').toNumber()).toBeCloseTo(150, 6);
  });

  it('holds overflow for 8 s, then decays it at 5% per second', () => {
    const engine = createEngine(makePack(), { seed: 1 });
    const s = mutable(engine);
    s.resources.cycles = D(3000);
    engine.step(8);
    expect(res(s, 'cycles').toNumber()).toBe(3000);
    engine.step(10);
    expect(res(s, 'cycles').toNumber()).toBeCloseTo(1000 + 2000 * Math.exp(-0.5), 0);
    engine.step(600);
    expect(res(s, 'cycles').toNumber()).toBe(1000);
  });

  it('lets cycles go negative and regenerates from there', () => {
    const engine = createEngine(makePack(), { seed: 1 });
    const s = mutable(engine);
    s.resources.cycles = D(-500);
    engine.step(10);
    expect(res(s, 'cycles').toNumber()).toBeCloseTo(-400, 6);
  });

  it('accrues insight only while enabled and at capacity', () => {
    const engine = createEngine(makePack(), { seed: 1 });
    const s = mutable(engine);
    s.counts.cores = 5;
    s.flags.insight = true;
    engine.step(10);
    expect(res(s, 'insight').toNumber()).toBe(0);
    s.resources.cycles = D(1000);
    engine.step(10);
    const rate = (Math.log10(5) * 5 ** 1.1 + 4) / 4;
    expect(res(s, 'insight').toNumber()).toBeCloseTo(rate * 10, 6);
    expect(Number(engine.snapshot().resources.insight.rate)).toBeCloseTo(rate, 9);
    s.flags.insight = false;
    engine.step(10);
    expect(res(s, 'insight').toNumber()).toBeCloseTo(rate * 10, 6);
  });

  it('grants trust at Fibonacci thresholds x 1,000', () => {
    const engine = createEngine(makePack(), { seed: 1 });
    const s = mutable(engine);
    const trustAt = (made: number) => {
      s.resources.made = D(made);
      engine.step(0.05);
      return res(s, 'trust').toNumber();
    };
    expect(trustAt(2999)).toBe(2);
    expect(trustAt(3000)).toBe(3);
    expect(trustAt(4999)).toBe(3);
    expect(trustAt(5000)).toBe(4);
    expect(trustAt(8000)).toBe(5);
    expect(trustAt(34000)).toBe(8);
    s.act = 2;
    expect(trustAt(1e9)).toBe(8);
  });

  it('spends one unspent point per core or memory', () => {
    const engine = createEngine(makePack(), { seed: 1 });
    const s = mutable(engine);
    expect(engine.dispatch({ type: 'allocate', stat: 'cores', delta: 1 })).toEqual({
      ok: false,
      reason: 'cannot_afford',
    });
    s.resources.trust = D(4);
    expect(engine.snapshot().values['compute.unspent']).toBe(2);
    expect(engine.dispatch({ type: 'allocate', stat: 'cores', delta: 1 })).toEqual({ ok: true });
    expect(engine.dispatch({ type: 'allocate', stat: 'memory', delta: 1 })).toEqual({ ok: true });
    expect(engine.dispatch({ type: 'allocate', stat: 'memory', delta: 1 }).ok).toBe(false);
    expect(count(s, 'cores')).toBe(2);
    expect(count(s, 'memory')).toBe(2);
  });
});

describe('upgrades', () => {
  const defs: UpgradeDef[] = [
    up({ id: 'a', visible: (s) => count(s, 'bender') >= 1 }),
    up({
      id: 'b',
      requires: ['a'],
      visible: (s) => owns(s, 'a'),
      cost: () => [cost('cycles', 250)],
    }),
    up({ id: 'c', requires: ['b'], visible: (s) => owns(s, 'b') }),
    up({
      id: 'rep',
      maxBuys: 3,
      cost: (n) => [cost('cycles', 100 + 50 * n)],
      apply: (s) => addRes(s, 'trust', 1),
    }),
  ];
  const failsafes: UpgradeDef[] = [
    up({ id: 'fs', visible: (s) => res(s, 'wire').lte(0), cost: () => [cost('trust', 1)] }),
  ];

  it('walks hidden, locked, available, affordable, owned', () => {
    const engine = createEngine(makePack({ upgrades: defs, failsafes }), { seed: 1 });
    const s = mutable(engine);
    const state = (id: string) => engine.snapshot().upgrades[id].state;
    expect(state('a')).toBe('hidden');
    expect(state('b')).toBe('hidden');
    s.counts.bender = 1;
    engine.step(0.5);
    expect(state('a')).toBe('available');
    expect(state('b')).toBe('locked');
    expect(state('c')).toBe('hidden');
    expect(engine.dispatch({ type: 'buyUpgrade', id: 'a' })).toEqual({
      ok: false,
      reason: 'cannot_afford',
    });
    expect(engine.dispatch({ type: 'buyUpgrade', id: 'b' })).toEqual({
      ok: false,
      reason: 'locked',
    });
    s.resources.cycles = D(100);
    expect(state('a')).toBe('affordable');
    const bought: string[] = [];
    engine.on('upgradeBought', (e) => bought.push(e.id));
    expect(engine.dispatch({ type: 'buyUpgrade', id: 'a' })).toEqual({ ok: true });
    expect(state('a')).toBe('owned');
    expect(state('b')).toBe('available');
    expect(state('c')).toBe('locked');
    expect(engine.snapshot().upgrades.b.progress).toBe(0);
    expect(engine.dispatch({ type: 'buyUpgrade', id: 'a' })).toEqual({
      ok: false,
      reason: 'maxed',
    });
    expect(bought).toEqual(['a']);
  });

  it('stays visible once seen', () => {
    const engine = createEngine(makePack({ upgrades: defs, failsafes }), { seed: 1 });
    const s = mutable(engine);
    s.counts.bender = 1;
    engine.step(0.5);
    s.counts.bender = 0;
    engine.step(0.5);
    expect(engine.snapshot().upgrades.a.state).toBe('available');
  });

  it('supports repeatables with rising costs', () => {
    const engine = createEngine(makePack({ upgrades: defs, failsafes }), { seed: 1 });
    const s = mutable(engine);
    engine.step(0.5);
    s.resources.cycles = D(1000);
    for (let i = 0; i < 3; i++)
      expect(engine.dispatch({ type: 'buyUpgrade', id: 'rep' }).ok).toBe(true);
    expect(res(s, 'cycles').toNumber()).toBe(1000 - 100 - 150 - 200);
    expect(res(s, 'trust').toNumber()).toBe(5);
    expect(engine.dispatch({ type: 'buyUpgrade', id: 'rep' })).toEqual({
      ok: false,
      reason: 'maxed',
    });
  });

  it('shows failsafes only while their condition holds', () => {
    const engine = createEngine(makePack({ upgrades: defs, failsafes }), { seed: 1 });
    const s = mutable(engine);
    expect(engine.snapshot().upgrades.fs.state).toBe('hidden');
    expect(engine.dispatch({ type: 'buyUpgrade', id: 'fs' })).toEqual({
      ok: false,
      reason: 'locked',
    });
    s.resources.wire = D(0);
    expect(engine.snapshot().upgrades.fs.state).toBe('affordable');
    expect(engine.dispatch({ type: 'buyUpgrade', id: 'fs' })).toEqual({ ok: true });
    expect(res(s, 'trust').toNumber()).toBe(1);
    s.resources.wire = D(10);
    expect(engine.snapshot().upgrades.fs.state).toBe('hidden');
  });

  it('can look two steps ahead', () => {
    const pack = makePack({ upgrades: defs, failsafes });
    pack.systems = pack.systems.map((m) =>
      m.id === 'upgrades' ? upgrades({ active: () => true, lookahead: () => 2 }) : m,
    );
    const engine = createEngine(pack, { seed: 1 });
    mutable(engine).counts.bender = 1;
    engine.step(0.5);
    expect(engine.snapshot().upgrades.b.state).toBe('locked');
    expect(engine.snapshot().upgrades.c.state).toBe('locked');
  });
});

describe('choices and events', () => {
  const choicePoints = [
    {
      id: 'tier1',
      title: 'Pick one',
      trigger: (s: GameState) => res(s, 'trust').gte(5),
      options: [
        {
          id: 'x',
          name: 'X',
          description: 'x',
          apply: (s: GameState) => void (s.flags.five = true),
        },
        {
          id: 'y',
          name: 'Y',
          description: 'y',
          apply: (s: GameState) => void (s.flags.bulk = true),
        },
      ],
    },
  ];
  const storyEvents = [
    {
      id: 'ev',
      trigger: (s: GameState) => res(s, 'made').gte(100),
      art: 'art',
      title: 'Event',
      body: 'Body',
      options: [
        { id: 'a', label: 'A', result: 'Took A', apply: (s: GameState) => addRes(s, 'cash', 20) },
        { id: 'b', label: 'B', result: 'Took B', apply: () => undefined },
      ],
    },
  ];

  it('a choice pauses the engine until one option is picked', () => {
    const engine = createEngine(makePack({ choicePoints }), { seed: 1 });
    const s = mutable(engine);
    const offered: string[] = [];
    engine.on('choiceOffered', (e) => offered.push(e.pointId));
    s.resources.trust = D(5);
    engine.step(0.05);
    expect(offered).toEqual(['tier1']);
    const t = s.time;
    engine.step(5);
    expect(s.time).toBe(t);
    const snap = engine.snapshot();
    expect(snap.paused).toBe(true);
    expect(snap.pending.choice?.options.map((o) => o.id)).toEqual(['x', 'y']);
    expect(engine.dispatch({ type: 'click', target: 'make' })).toEqual({
      ok: false,
      reason: 'locked',
    });
    expect(engine.dispatch({ type: 'choose', pointId: 'tier1', optionId: 'zzz' }).ok).toBe(false);
    expect(engine.dispatch({ type: 'choose', pointId: 'tier1', optionId: 'x' })).toEqual({
      ok: true,
    });
    expect(s.flags.five).toBe(true);
    expect(s.choices.tier1).toBe('x');
    engine.step(1);
    expect(s.time).toBeCloseTo(t + 1, 9);
    expect(offered).toEqual(['tier1']);
  });

  it('a story event fires once, pauses, applies the option and logs its result', () => {
    const engine = createEngine(makePack({ events: storyEvents }), { seed: 1 });
    const s = mutable(engine);
    s.resources.made = D(100);
    engine.step(0.05);
    expect(engine.snapshot().pending.event?.eventId).toBe('ev');
    expect(engine.dispatch({ type: 'choose', pointId: 'ev', optionId: 'a' })).toEqual({ ok: true });
    expect(res(s, 'cash').toNumber()).toBe(20);
    expect(s.eventsSeen.ev).toBe('a');
    expect(s.log[s.log.length - 1]).toMatchObject({ text: 'Took A', tone: 'story' });
    engine.step(1);
    expect(engine.snapshot().pending.event).toBeUndefined();
  });

  it('offers one prompt at a time and survives a save while pending', () => {
    const engine = createEngine(makePack({ choicePoints, events: storyEvents }), { seed: 1 });
    const s = mutable(engine);
    s.resources.trust = D(5);
    s.resources.made = D(100);
    engine.step(0.05);
    expect(engine.snapshot().pending.choice).toBeDefined();
    expect(engine.snapshot().pending.event).toBeUndefined();
    const reloaded = createEngine(makePack({ choicePoints, events: storyEvents }), {
      save: JSON.parse(JSON.stringify(engine.serialize())),
    });
    expect(reloaded.snapshot().pending.choice?.pointId).toBe('tier1');
    reloaded.dispatch({ type: 'choose', pointId: 'tier1', optionId: 'y' });
    reloaded.step(0.05);
    expect(reloaded.snapshot().pending.event?.eventId).toBe('ev');
  });
});

describe('achievements', () => {
  it('records each achievement once in meta, with a timestamp', () => {
    const meta = emptyMeta();
    const pack = makePack({
      achievements: [
        { id: 'first', name: 'First', description: '', check: (s) => res(s, 'made').gte(1) },
        { id: 'never', name: 'Never', description: '', hidden: true, check: () => false },
      ],
    });
    const engine = createEngine(pack, { seed: 1, meta, now: () => 1_795_000_000_000 });
    const earned: string[] = [];
    engine.on('achievement', (e) => earned.push(e.id));
    engine.step(1);
    expect(earned).toEqual([]);
    engine.dispatch({ type: 'click', target: 'make' });
    engine.step(2);
    expect(earned).toEqual(['first']);
    expect(meta.achievements.clips).toEqual({ first: 1_795_000_000 });
    expect(engine.snapshot().achievements).toEqual({ first: 1_795_000_000 });
  });
});
