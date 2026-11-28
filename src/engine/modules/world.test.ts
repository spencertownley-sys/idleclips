import { describe, expect, it } from 'vitest';
import { D } from '../decimal';
import { createEngine } from '../index';
import { count, emptyMeta, emptyState, res, stat } from '../state';
import { makeTestPack } from '../testing/testPack';
import type { GamePack, GameState } from '../types';
import { achievements } from './achievements';
import { battles, shipsShown, type BattlesSlice } from './battles';
import { chain } from './chain';
import { power } from './power';
import { buyPerk, prestige } from './prestige';
import { probes, type ProbesView } from './probes';
import { giftRate, giftSize, swarm } from './swarm';

function makePack(): GamePack {
  const base = makeTestPack();
  const grid = power({
    supply: (s) => 0.5 * count(s, 'panel'),
    demand: (s) => 0.01 * count(s, 'drone') + 2 * count(s, 'plant'),
    capacity: (s) => 10_000 * count(s, 'cell'),
    charge: 'charge',
    flywheel: (s) => !!s.flags.flywheel,
    flywheelRate: 0.05,
    enabled: () => true,
    fullStat: 'full',
    brownoutFlag: 'brownout',
    brownoutBelow: 0.1,
  });
  const hive = swarm({
    id: 'hive',
    sliderId: 'hive',
    sliderMax: 200,
    sliderDefault: 100,
    members: (s) => count(s, 'drone'),
    gift: 'gifts',
    giftStat: 'gifts',
    giftThreshold: 125_000,
    unlocked: (s) => !!s.flags.hive,
    restless: {
      when: (s) => !!s.flags.bored,
      seconds: 300,
      buyId: 'amuse',
      currency: 'insight',
      cost: (n) => 10_000 + 10_000 * n,
    },
    tangled: {
      groups: (s) => [count(s, 'ha'), count(s, 'sp')],
      ratio: 1.5,
      fillPerSecond: 0.01,
      buyId: 'align',
      currency: 'foresight',
      cost: 5000,
      flag: 'tangled',
    },
  });
  const fleet = probes({
    population: 'probes',
    drifted: 'rogue',
    stats: [
      { id: 'speed', name: 'Speed', effect: '' },
      { id: 'survey', name: 'Survey', effect: '' },
      { id: 'rep', name: 'Replication', effect: '' },
      { id: 'shield', name: 'Shielding', effect: '' },
      {
        id: 'arms',
        name: 'Arms',
        effect: '',
        locked: (s) => !s.flags.arms,
        bonus: (s) => (s.flags.warlike ? 2 : 0),
      },
    ],
    launch: { buyId: 'launch', currency: 'clips', cost: () => 1e17 },
    trust: {
      buyId: 'ptrust',
      currency: 'foresight',
      cost: (t) => Math.floor((t + 1) ** 1.47 * 500),
      startCap: 20,
    },
    cap: { buyId: 'pcap', currency: 'renown', cost: 91_118, step: 10 },
    explore: {
      rate: (_s, lv) => 1.75e20 * lv.speed * lv.survey,
      into: 'matter',
      total: 3e55,
      stat: 'explored',
    },
    replicate: (_s, lv) => 0.005 * lv.rep,
    hazard: (_s, lv) => 1 / (3 * lv.shield ** 1.6 + 1),
    drift: (_s, trust) => 0.0001 * trust ** 1.2,
    builders: [
      { countKey: 'plant', rate: (_s, lv) => 0.0001 * lv.speed, cost: 1e8, currency: 'clips' },
    ],
    lostStats: { hazard: 'lost.hazard', drift: 'lost.drift', battle: 'lost.battle' },
    unlocked: () => true,
  });
  return {
    ...base,
    resources: [
      'matter',
      'ore',
      'wire',
      'clips',
      'charge',
      'gifts',
      'insight',
      'foresight',
      'probes',
      'rogue',
      'renown',
    ].map((id) => ({ id, name: id, icon: id, acts: [1] })),
    buyables: [],
    panels: [],
    achievements: [
      { id: 'ended', name: 'Ended', description: '', check: (s) => !!s.flags['end.go'] },
    ],
    prestige: {
      currencyName: 'Echoes',
      perks: [
        { id: 'a', name: 'A', description: '', cost: 1, maxLevel: 2 },
        { id: 'b', name: 'B', description: '', cost: 3, maxLevel: 1 },
      ],
    },
    systems: [
      grid,
      hive,
      chain({
        enabled: () => true,
        multiplier: (s) => grid.performance(s),
        stages: [
          {
            id: 'harvest',
            from: 'matter',
            to: ['ore'],
            stat: 'used',
            count: (s) => count(s, 'ha'),
            rate: () => 2.6e9,
          },
          {
            id: 'spin',
            from: 'ore',
            to: ['wire'],
            count: (s) => count(s, 'sp'),
            rate: (s) => 1.6e9 * hive.workMultiplier(s),
          },
          {
            id: 'forge',
            from: 'wire',
            to: ['clips'],
            count: (s) => count(s, 'plant'),
            rate: (s) => (s.flags.loop ? D(1000).pow(count(s, 'plant')).mul(1e11) : 1e11),
          },
        ],
      }),
      fleet,
      battles({
        own: 'probes',
        enemy: 'rogue',
        minEnemy: 1e6,
        chance: 0.05,
        rounds: 12,
        roundSeconds: 0.5,
        lossCoef: 0.08,
        enemyStrength: 1.75,
        rMin: 0.5,
        rMax: 1.5,
        strength: (s) => fleet.levels(s).arms,
        renown: 'renown',
        shipsPer: 1e6,
        maxShips: 200,
        streakBonus: (s) => (s.flags.streaks ? 10 : 0),
        lostStat: 'lost.battle',
        unlocked: () => true,
      }),
      prestige({
        finished: (s) => (s.flags.done ? 'go' : null),
        finale: () => ({ title: 'The End', lines: ['done'], reward: '+1' }),
        reward: 1,
      }),
      achievements(),
    ],
    initialState() {
      const s = emptyState('clips', 99);
      s.resources.matter = D(6e27);
      return s;
    },
  };
}

const boot = (seed = 1, meta = emptyMeta()) => {
  const engine = createEngine(makePack(), { seed, meta });
  return { engine, s: engine.getState() as GameState, meta };
};

describe('chain', () => {
  it('moves matter to ore to wire to clips at count x rate, limited by what is upstream', () => {
    const { engine, s } = boot();
    s.counts.ha = 2;
    engine.step(10);
    expect(res(s, 'ore').toNumber()).toBeCloseTo(2 * 2.6e9 * 10, -3);
    expect(stat(s, 'used').toNumber()).toBeCloseTo(5.2e10, -3);
    s.counts.sp = 10;
    s.counts.plant = 1;
    s.counts.panel = 10;
    engine.step(10);
    // Spinners could take 1.6e11, but only 5.2e10 of ore is on hand plus 5.2e10 arriving.
    expect(res(s, 'ore').toNumber()).toBeLessThan(1e9);
    expect(res(s, 'clips').toNumber()).toBeGreaterThan(9e10);
    expect(res(s, 'clips').add(res(s, 'wire')).add(res(s, 'ore')).toNumber()).toBeCloseTo(
      2 * 2.6e9 * 20,
      -3,
    );
  });

  it('computes count-based multipliers from counts each step (no drift across saves)', () => {
    const a = boot();
    a.s.resources.wire = D('1e400');
    a.s.counts.plant = 50;
    a.s.counts.panel = 1000;
    a.s.flags.loop = true;
    a.engine.step(1);
    expect(a.s.resources.clips.exponent).toBe(162); // 50 * 1e11 * 1000^50 = 5e162 per second
    const b = createEngine(makePack(), { save: JSON.parse(JSON.stringify(a.engine.serialize())) });
    a.engine.step(5);
    b.step(5);
    expect(b.getState().resources.clips.eq(a.s.resources.clips)).toBe(true);
  });

  it('can empty the source exactly', () => {
    const { engine, s } = boot();
    s.resources.matter = D(1e10);
    s.counts.ha = 100;
    engine.step(1);
    expect(res(s, 'matter').toNumber()).toBe(0);
    expect(res(s, 'ore').toNumber()).toBeCloseTo(1e10, 0);
  });
});

describe('power', () => {
  it('runs at 100% while supply or storage covers demand, else supply / demand', () => {
    const { engine, s } = boot();
    s.counts.panel = 4; // 2 MW
    s.counts.plant = 2; // 4 MW
    engine.step(1);
    expect(engine.snapshot().values['power.performance']).toBeCloseTo(0.5, 9);
    s.counts.cell = 1;
    s.resources.charge = D(100);
    engine.step(10);
    expect(engine.snapshot().values['power.performance']).toBe(1);
    expect(res(s, 'charge').toNumber()).toBeCloseTo(80, 6);
    engine.step(60);
    expect(res(s, 'charge').toNumber()).toBe(0);
    expect(engine.snapshot().values['power.performance']).toBeCloseTo(0.5, 9);
  });

  it('charges storage from surplus, up to capacity', () => {
    const { engine, s } = boot();
    s.counts.panel = 100; // 50 MW
    s.counts.drone = 1000; // 10 MW
    s.counts.cell = 1;
    engine.step(100);
    expect(res(s, 'charge').toNumber()).toBeCloseTo(4000, 3);
    engine.step(1000);
    expect(res(s, 'charge').toNumber()).toBe(10_000);
    expect(stat(s, 'full').toNumber()).toBeCloseTo(1100, 3);
  });

  it('flywheel adds 5% per second at full power and resets on a shortfall', () => {
    const { engine, s } = boot();
    s.flags.flywheel = true;
    s.counts.panel = 10;
    s.counts.plant = 1;
    engine.step(10);
    expect(engine.snapshot().values['power.performance']).toBeCloseTo(1.5, 6);
    s.counts.plant = 100;
    engine.step(1);
    expect(engine.snapshot().values['power.performance']).toBeCloseTo(0.025, 6);
    expect(s.flags.brownout).toBe(true);
  });
});

describe('swarm', () => {
  it('uses the documented gift formulas', () => {
    expect(giftRate(1000, 100)).toBeCloseTo(Math.log(1000) * 100, 9);
    expect(giftSize(1000, 100)).toBe(3);
    expect(giftSize(200, 100)).toBe(2);
    expect(giftSize(50, 10)).toBe(1);
  });

  it('trades output for gifts with the slider', () => {
    const { engine, s } = boot();
    s.flags.hive = true;
    s.counts.drone = 1000;
    const view = () => engine.snapshot().values;
    expect(view()['hive.work']).toBe(1);
    engine.dispatch({ type: 'setValue', id: 'hive', value: 0 });
    expect(view()['hive.work']).toBe(2);
    engine.step(600);
    expect(res(s, 'gifts').toNumber()).toBe(0);
    engine.dispatch({ type: 'setValue', id: 'hive', value: 200 });
    expect(view()['hive.work']).toBe(0);
    // ln(1000) * 200 = 1381.6 points per second: a gift every 90.5 s, each of size 6.
    engine.step(181);
    expect(res(s, 'gifts').toNumber()).toBe(12);
  });

  it('gets restless, stops at zero, and can be amused for a rising price', () => {
    const { engine, s } = boot();
    s.flags.hive = true;
    s.flags.bored = true;
    s.counts.drone = 1000;
    engine.step(299);
    expect(engine.snapshot().minigames.hive).toMatchObject({ stopped: false, mood: 'restless' });
    engine.step(2);
    expect(engine.snapshot().minigames.hive).toMatchObject({ stopped: true });
    const before = res(s, 'gifts').toNumber();
    engine.step(500);
    expect(res(s, 'gifts').toNumber()).toBe(before);
    s.resources.insight = D(30_000);
    expect(engine.dispatch({ type: 'buy', id: 'amuse', amount: 1 })).toEqual({ ok: true });
    expect(res(s, 'insight').toNumber()).toBe(20_000);
    expect(engine.snapshot().buyables.amuse.cost[0].amount).toBe('20000');
    engine.step(1);
    expect(engine.snapshot().minigames.hive).toMatchObject({ stopped: false });
  });

  it('tangles when one group outnumbers the other by more than 1.5 to 1', () => {
    const { engine, s } = boot();
    s.flags.hive = true;
    s.counts.ha = 150;
    s.counts.sp = 100;
    engine.step(50);
    expect(engine.snapshot().values['hive.tangle']).toBe(0);
    s.counts.ha = 151;
    engine.step(50);
    expect(engine.snapshot().values['hive.tangle']).toBeCloseTo(0.5, 2);
    engine.step(51);
    expect(s.flags.tangled).toBe(true);
    expect(engine.snapshot().minigames.hive).toMatchObject({ stopped: true });
    s.resources.foresight = D(5000);
    engine.dispatch({ type: 'buy', id: 'align', amount: 1 });
    expect(engine.snapshot().values['hive.tangle']).toBe(0);
  });
});

describe('probes', () => {
  const design = (
    engine: ReturnType<typeof boot>['engine'],
    s: GameState,
    points: Record<string, number>,
  ) => {
    s.resources.foresight = D(1e9);
    const total = Object.values(points).reduce((a, b) => a + b, 0);
    for (let i = 0; i < total; i++) engine.dispatch({ type: 'buy', id: 'ptrust', amount: 1 });
    for (const [id, n] of Object.entries(points)) {
      for (let i = 0; i < n; i++)
        engine.dispatch({ type: 'allocate', stat: `probes.${id}`, delta: 1 });
    }
  };

  it('charges floor((trust + 1) ^ 1.47 * 500) per point and stops at the cap', () => {
    const { engine, s } = boot();
    s.resources.foresight = D(1e9);
    const costs: string[] = [];
    for (let i = 0; i < 25; i++) {
      costs.push(engine.snapshot().buyables.ptrust.cost[0].amount);
      engine.dispatch({ type: 'buy', id: 'ptrust', amount: 1 });
    }
    expect(costs.slice(0, 3)).toEqual([
      '500',
      String(Math.floor(2 ** 1.47 * 500)),
      String(Math.floor(3 ** 1.47 * 500)),
    ]);
    expect((engine.snapshot().minigames.probes as ProbesView).trust).toBe(20);
    s.resources.renown = D(91_118);
    expect(engine.dispatch({ type: 'buy', id: 'pcap', amount: 1 })).toEqual({ ok: true });
    expect((engine.snapshot().minigames.probes as ProbesView).cap).toBe(30);
  });

  it('moves points freely, refuses locked stats, and counts bonus levels', () => {
    const { engine, s } = boot();
    design(engine, s, { speed: 2, survey: 1 });
    expect(engine.dispatch({ type: 'allocate', stat: 'probes.arms', delta: 1 })).toEqual({
      ok: false,
      reason: 'locked',
    });
    expect(engine.dispatch({ type: 'allocate', stat: 'probes.speed', delta: 1 })).toEqual({
      ok: false,
      reason: 'cannot_afford',
    });
    engine.dispatch({ type: 'allocate', stat: 'probes.speed', delta: -1 });
    expect(engine.dispatch({ type: 'allocate', stat: 'probes.rep', delta: 1 })).toEqual({
      ok: true,
    });
    s.flags.arms = true;
    s.flags.warlike = true;
    const view = engine.snapshot().minigames.probes as ProbesView;
    expect(view.stats.find((x) => x.id === 'arms')).toMatchObject({
      points: 0,
      bonus: 2,
      locked: false,
    });
    expect(view.used).toBe(3);
  });

  it('integrates replication, hazards and drift as rates of the population', () => {
    const { engine, s } = boot();
    design(engine, s, { rep: 6, shield: 4, speed: 1, survey: 1 });
    s.resources.clips = D(1e30);
    s.resources.probes = D(1e6);
    const hazard = 1 / (3 * 4 ** 1.6 + 1);
    const drift = 0.0001 * 12 ** 1.2;
    const net = 0.005 * 6 - hazard - drift;
    engine.step(100);
    expect(res(s, 'probes').toNumber() / 1e6).toBeCloseTo(Math.exp(net * 100), 1);
    expect(res(s, 'rogue').toNumber()).toBeGreaterThan(0);
    expect(stat(s, 'lost.hazard').gt(stat(s, 'lost.drift'))).toBe(true);
    expect(stat(s, 'explored').toNumber()).toBeGreaterThan(1e6 * 1.75e20 * 100 * 0.5);
    expect(res(s, 'matter').gt(6e27)).toBe(true);
    expect(count(s, 'plant')).toBeGreaterThan(0);
  });

  it('keeps fractional probes and cannot replicate without the launch price', () => {
    const { engine, s } = boot();
    design(engine, s, { rep: 10, shield: 10 });
    s.resources.probes = D(0.5);
    s.resources.clips = D(0);
    engine.step(10);
    expect(res(s, 'probes').toNumber()).toBeLessThan(0.5);
    expect(res(s, 'probes').toNumber()).toBeGreaterThan(0.4);
  });

  it('launches by hand for the launch cost', () => {
    const { engine, s } = boot();
    s.resources.clips = D(2.5e17);
    expect(engine.dispatch({ type: 'buy', id: 'launch', amount: 'max' })).toEqual({ ok: true });
    expect(res(s, 'probes').toNumber()).toBe(2);
    expect(engine.dispatch({ type: 'buy', id: 'launch', amount: 1 })).toEqual({
      ok: false,
      reason: 'cannot_afford',
    });
  });
});

describe('battles', () => {
  it('shows min(200, ceil(side / 1e6)) ships', () => {
    expect(shipsShown(D(1), 1e6, 200)).toBe(1);
    expect(shipsShown(D(2.5e6), 1e6, 200)).toBe(3);
    expect(shipsShown(D('1e30'), 1e6, 200)).toBe(200);
  });

  function fight(arms: boolean, seed: number) {
    const { engine, s } = boot(seed);
    if (arms) {
      s.flags.arms = true;
      s.flags.warlike = true;
    }
    s.resources.probes = D(1e12);
    s.resources.rogue = D(1e8);
    const phases: string[] = [];
    engine.on('battle', (e) => phases.push(e.phase));
    for (let i = 0; i < 4000 && (s.systems.battles as BattlesSlice).fought === 0; i++)
      engine.step(0.05);
    const started = hashless(s);
    for (let i = 0; i < 200 && (s.systems.battles as BattlesSlice).active; i++) engine.step(0.05);
    return { engine, s, phases, started, slice: s.systems.battles as BattlesSlice };
  }
  const hashless = (s: GameState) => ({
    probes: res(s, 'probes').toNumber(),
    rogue: res(s, 'rogue').toNumber(),
  });

  it('with 0 arms the enemy takes no losses and the battle is lost', () => {
    const { s, slice, phases, started } = fight(false, 3);
    expect(phases[0]).toBe('start');
    expect(phases[phases.length - 1]).toBe('end');
    expect(phases.filter((p) => p === 'round').length).toBe(12);
    expect(res(s, 'rogue').toNumber()).toBeGreaterThanOrEqual(started.rogue);
    expect(slice.losses).toBe(1);
    expect(slice.last?.won).toBe(false);
    expect(stat(s, 'lost.battle').gt(0)).toBe(true);
    expect(res(s, 'renown').toNumber()).toBe(0);
  });

  it('with arms the committed enemy is destroyed and renown is won', () => {
    const { s, slice } = fight(true, 3);
    expect(slice.wins).toBe(1);
    expect(slice.streak).toBe(1);
    expect(res(s, 'renown').toNumber()).toBeGreaterThan(0);
    expect(res(s, 'renown').toNumber()).toBeLessThanOrEqual(200);
    expect(res(s, 'rogue').toNumber()).toBeLessThan(1e8);
  });

  it('resumes a battle from a save taken mid-fight', () => {
    const { engine, s } = boot(3);
    s.resources.probes = D(1e12);
    s.resources.rogue = D(1e8);
    for (let i = 0; i < 4000 && !(s.systems.battles as BattlesSlice).active; i++) engine.step(0.05);
    engine.step(2);
    expect((engine.getState().systems.battles as BattlesSlice).active?.round).toBeGreaterThan(0);
    const copy = createEngine(makePack(), { save: JSON.parse(JSON.stringify(engine.serialize())) });
    engine.step(30);
    copy.step(30);
    expect(res(copy.getState(), 'probes').eq(res(s, 'probes'))).toBe(true);
    expect(copy.getState().systems.battles).toEqual(s.systems.battles);
  });
});

describe('prestige', () => {
  it('finishing a run grants currency, shows the finale, then restarts', () => {
    const { engine, s, meta } = boot();
    const earned: string[] = [];
    const resets: string[] = [];
    engine.on('achievement', (e) => earned.push(e.id));
    engine.on('reset', (e) => resets.push(e.reason));
    s.flags.done = true;
    engine.step(0.05);
    expect(meta.prestige.clips.currency).toBe(1);
    expect(meta.runsFinished.clips).toBe(1);
    expect(earned).toEqual(['ended']);
    const snap = engine.snapshot();
    expect(snap.paused).toBe(true);
    expect(snap.pending.finale).toMatchObject({ ending: 'go', title: 'The End' });
    engine.step(100);
    expect(meta.prestige.clips.currency).toBe(1);
    expect(engine.dispatch({ type: 'choose', pointId: 'finale', optionId: 'again' })).toEqual({
      ok: true,
    });
    expect(resets).toEqual(['restart']);
    expect(engine.getState().flags.done).toBeUndefined();
    expect(engine.snapshot().pending.finale).toBeUndefined();
  });

  it('spends currency on perks up to their max level', () => {
    const { engine, meta } = boot();
    meta.prestige.clips = { currency: 3, perks: {} };
    expect(engine.dispatch({ type: 'prestigeBuy', perkId: 'a' })).toEqual({ ok: true });
    expect(engine.dispatch({ type: 'prestigeBuy', perkId: 'a' })).toEqual({ ok: true });
    expect(engine.dispatch({ type: 'prestigeBuy', perkId: 'a' })).toEqual({
      ok: false,
      reason: 'maxed',
    });
    expect(engine.dispatch({ type: 'prestigeBuy', perkId: 'b' })).toEqual({
      ok: false,
      reason: 'cannot_afford',
    });
    expect(engine.dispatch({ type: 'prestigeBuy', perkId: 'zzz' })).toEqual({
      ok: false,
      reason: 'invalid',
    });
    expect(engine.snapshot().prestige).toEqual({ currency: 1, perks: { a: 2 } });
    expect(buyPerk(meta, 'other', makePack().prestige, 'a')).toEqual({
      ok: false,
      reason: 'cannot_afford',
    });
  });
});
