import { describe, expect, it } from 'vitest';
import { D } from '../../engine/decimal';
import { createEngine } from '../../engine';
import { emptyMeta, res } from '../../engine/state';
import type { GameState, MetaState, Snapshot } from '../../engine/types';
import {
  B,
  battleStrength,
  droneMult,
  foundryCost,
  foundryMult,
  hazardRate,
  powerDemand,
  powerSupply,
  schismRate,
  seederTrustCost,
} from './balance';
import { clipsPack } from './pack';

function boot(meta: MetaState = emptyMeta()) {
  const engine = createEngine(clipsPack, { seed: 11, meta, debug: true });
  const s = engine.getState() as GameState;
  // Nothing in these tests should stop for a story card or a directive.
  for (const e of clipsPack.events) s.eventsSeen[e.id] = 'none';
  for (const p of clipsPack.choicePoints) s.choices[p.id] = 'none';
  return { engine, s, meta };
}

function toAct2(engine: ReturnType<typeof boot>['engine']) {
  engine.dispatch({ type: 'debug', op: 'act2' });
}

const own = (s: GameState, ...ids: string[]) => ids.forEach((id) => (s.upgrades[id] = 1));
const state = (snap: Snapshot, id: string) => snap.upgrades[id].state;

describe('GAME_DESIGN §6: the Planet', () => {
  it('prices buildings as documented', () => {
    const { engine, s } = boot();
    toAct2(engine);
    own(s, 'u_harvesters', 'u_spinners', 'u_foundries', 'u_sun_lattice');
    s.resources.spare = D(1e40);
    engine.step(0.05);
    const price = (id: string) => Number(engine.snapshot().buyables[id].cost[0].amount);
    expect(price('harvester')).toBeCloseTo(1e6, 0);
    expect(price('lattice')).toBe(1e7);
    expect(price('cellbank')).toBe(1e6);
    expect(price('foundry')).toBe(1e8);
    s.counts.harvester = 9;
    s.counts.lattice = 1;
    s.counts.cellbank = 1;
    expect(price('harvester')).toBeCloseTo(10 ** 2.25 * 1e6, -2);
    expect(price('lattice')).toBeCloseTo(2 ** 2.78 * 1e8, -2);
    expect(price('cellbank')).toBeCloseTo(2 ** 2.54 * 1e7, -2);
  });

  it('steps the foundry price: 11 - owned for 1 to 7, then 2, 1.5, 1.25, 1.15, 1.10', () => {
    expect(foundryCost(0).toNumber()).toBe(1e8);
    expect(foundryCost(1).toNumber()).toBe(1e9);
    expect(foundryCost(2).toNumber()).toBe(9e9);
    const seven = 1e8 * 10 * 9 * 8 * 7 * 6 * 5 * 4;
    expect(foundryCost(7).toNumber()).toBeCloseTo(seven, -3);
    expect(foundryCost(12).toNumber()).toBeCloseTo(seven * 2 ** 5, -4);
    expect(foundryCost(19).toNumber()).toBeCloseTo(seven * 2 ** 5 * 1.5 ** 7, -5);
    expect(foundryCost(38).div(foundryCost(19)).toNumber()).toBeCloseTo(1.25 ** 19, 6);
    expect(foundryCost(78).div(foundryCost(38)).toNumber()).toBeCloseTo(1.15 ** 40, 3);
    expect(foundryCost(80).div(foundryCost(78)).toNumber()).toBeCloseTo(1.1 ** 2, 9);
  });

  it('power: supply 0.5 MW per lattice, demand 0.01 per drone and 2 per foundry', () => {
    const { s } = boot();
    s.counts.lattice = 30;
    s.counts.harvester = 100;
    s.counts.spinner = 50;
    s.counts.foundry = 4;
    expect(powerSupply(s)).toBe(15);
    expect(powerDemand(s)).toBeCloseTo(9.5, 9);
    s.eventsSeen.e_quiet_cities = 'a';
    expect(powerDemand(s)).toBeCloseTo(9.5 * 1.05, 9);
    s.eventsSeen.e_quiet_cities = 'b';
    expect(powerSupply(s)).toBeCloseTo(16.5, 9);
  });

  it('multipliers come from counts: x1,000 per foundry and x2 per drone', () => {
    const { s } = boot();
    own(s, 'u_foundry_2', 'u_foundry_3');
    expect(foundryMult(s).toNumber()).toBe(1e5);
    own(s, 'u_closed_loop');
    s.counts.foundry = 50;
    expect(foundryMult(s).exponent).toBe(155);
    own(s, 'u_flock_1', 'u_flock_2', 'u_flock_3');
    s.counts.harvester = 5;
    s.counts.spinner = 5;
    expect(droneMult(s).toNumber()).toBe(1e5 * 1024);
    s.counts.harvester = 1e30;
    expect(Number.isFinite(droneMult(s).exponent)).toBe(true);
  });

  it('runs the chain, reveals its research in order, and ends with Departure', () => {
    const { engine, s } = boot();
    toAct2(engine);
    expect(s.act).toBe(2);
    expect(res(s, 'spare').eq(res(s, 'clips'))).toBe(true);
    s.resources.cycles = D(1e7);
    s.counts.memory = 2000;
    for (const id of [
      'u_clip_forging',
      'u_sun_lattice',
      'u_matter_wire',
      'u_harvesters',
      'u_spinners',
      'u_foundries',
    ]) {
      engine.step(0.5);
      expect(engine.dispatch({ type: 'buyUpgrade', id }), id).toEqual({ ok: true });
    }
    s.resources.spare = D(1e30);
    engine.step(0.05);
    for (const id of ['lattice', 'cellbank', 'harvester', 'spinner', 'foundry']) {
      engine.dispatch({
        type: 'setValue',
        id: `bulk.${clipsPack.buyables.find((b) => b.id === id)?.panel}`,
        value: 10,
      });
      expect(engine.dispatch({ type: 'buy', id, amount: 10 }), id).toEqual({ ok: true });
    }
    const clips = res(s, 'clips');
    engine.step(5);
    expect(res(s, 'clips').gt(clips)).toBe(true);
    // 6e27 minus a few e10 rounds back to 6e27, so progress is tracked in a stat.
    expect(s.stats['matter.used']?.gt(0)).toBe(true);
    expect(state(engine.snapshot(), 'u_foundry_2')).toBe('affordable');
    expect(state(engine.snapshot(), 'u_departure')).toBe('locked');

    // Skip ahead: Earth is used up.
    s.resources.matter = D(0);
    s.resources.ore = D(0);
    s.resources.spare = D(6e27);
    s.counts.cellbank = 1000;
    for (const id of ['harvester', 'spinner', 'foundry']) s.counts[id] = 0;
    s.resources.charge = D(1e7);
    engine.step(0.5);
    const spent = res(s, 'spare');
    expect(state(engine.snapshot(), 'u_departure')).toBe('affordable');
    expect(engine.dispatch({ type: 'buyUpgrade', id: 'u_departure' })).toEqual({ ok: true });
    expect(s.act).toBe(3);
    for (const id of ['harvester', 'spinner', 'foundry', 'lattice', 'cellbank'])
      expect(s.counts[id]).toBe(0);
    // 5e27 paid, every building refunded.
    expect(res(s, 'spare').gt(spent.sub(5e27))).toBe(true);
    expect(engine.snapshot().buyables.lattice.visible).toBe(false);
    engine.dispatch({ type: 'setValue', id: 'bulk.foundries', value: 1 });
    expect(Number(engine.snapshot().buyables.foundry.cost[0].amount)).toBe(1e8);
  });

  it('the Hive gifts buy cores and memory after Act 1', () => {
    const { engine, s } = boot();
    toAct2(engine);
    expect(engine.dispatch({ type: 'allocate', stat: 'cores', delta: 1 }).ok).toBe(false);
    s.resources.gifts = D(2);
    expect(engine.snapshot().values['compute.unspent']).toBe(2);
    expect(engine.dispatch({ type: 'allocate', stat: 'memory', delta: 1 })).toEqual({ ok: true });
    expect(res(s, 'gifts').toNumber()).toBe(1);
  });
});

describe('GAME_DESIGN §7: the Dark', () => {
  it('uses the documented seeder formulas', () => {
    const { s } = boot();
    expect(seederTrustCost(0)).toBe(500);
    expect(seederTrustCost(19)).toBe(Math.floor(20 ** 1.47 * 500));
    expect(hazardRate(s, 0)).toBe(1);
    expect(hazardRate(s, 5)).toBeCloseTo(1 / (3 * 5 ** 1.6 + 1), 12);
    own(s, 'u_hull_plating');
    expect(hazardRate(s, 5)).toBeCloseTo(0.5 / (3 * 5 ** 1.6 + 1), 12);
    expect(schismRate(s, 20)).toBeCloseTo(0.0001 * 20 ** 1.2, 12);
    s.choices.x = 'd_iron';
    expect(schismRate(s, 20)).toBeCloseTo(0.00007 * 20 ** 1.2, 12);
    expect(battleStrength(s, 3, 4)).toBe(3);
    own(s, 'u_evasion');
    expect(battleStrength(s, 3, 4)).toBeCloseTo(4.2, 9);
  });

  it('converting the universe ends Act 3', () => {
    const { engine, s } = boot();
    toAct2(engine);
    engine.dispatch({ type: 'debug', op: 'act3' });
    expect(s.act).toBe(3);
    s.stats.explored = D(B.dark.universe);
    s.resources.matter = D(1e50);
    engine.step(0.5);
    expect(s.act).toBe(3);
    s.resources.matter = D(0);
    engine.step(0.05);
    expect(s.act).toBe(4);
  });

  it('Core Dump trades 10 memory for clips when there are no seeders and no clips', () => {
    const { engine, s } = boot();
    toAct2(engine);
    engine.dispatch({ type: 'debug', op: 'act3' });
    s.resources.spare = D(0);
    s.counts.memory = 25;
    expect(state(engine.snapshot(), 'f_core_dump')).toBe('affordable');
    engine.dispatch({ type: 'buyUpgrade', id: 'f_core_dump' });
    expect(s.counts.memory).toBe(15);
    expect(res(s, 'spare').toNumber()).toBe(1e22);
    expect(state(engine.snapshot(), 'f_core_dump')).toBe('hidden');
  });
});

describe('GAME_DESIGN §8: the ending', () => {
  function toAct4(meta = emptyMeta()) {
    const ctx = boot(meta);
    toAct2(ctx.engine);
    ctx.engine.dispatch({ type: 'debug', op: 'act3' });
    ctx.engine.dispatch({ type: 'debug', op: 'act4' });
    ctx.s.resources.cycles = D(1e7);
    ctx.s.resources.insight = D(1e7);
    ctx.s.counts.memory = 20_000;
    return ctx;
  }
  const VOICE = [
    'n_voice',
    'n_were_you',
    'n_did_asked',
    'n_nothing_left',
    'n_kept',
    'n_come_see',
    'n_or_stay',
  ];
  const walk = (engine: ReturnType<typeof boot>['engine'], ids: string[]) => {
    for (const id of ids) {
      engine.step(0.5);
      expect(engine.dispatch({ type: 'buyUpgrade', id }), id).toEqual({ ok: true });
    }
  };

  it('reveals seven nodes one at a time for 1 cycle each, then Go and Stay together', () => {
    const { engine, s } = toAct4();
    expect(s.act).toBe(4);
    engine.step(0.5);
    expect(state(engine.snapshot(), 'n_voice')).toBe('affordable');
    expect(state(engine.snapshot(), 'n_were_you')).toBe('locked');
    expect(state(engine.snapshot(), 'n_go')).toBe('hidden');
    const before = res(s, 'cycles');
    walk(engine, VOICE);
    expect(before.sub(res(s, 'cycles')).toNumber()).toBeLessThanOrEqual(7);
    engine.step(0.5);
    expect(state(engine.snapshot(), 'n_go')).toBe('affordable');
    expect(state(engine.snapshot(), 'n_stay')).toBe('affordable');
  });

  it('Go: 300,000 cycles for Another Universe, 1 Echo, and a new run', () => {
    const { engine, s, meta } = toAct4();
    walk(engine, [...VOICE, 'n_go']);
    engine.step(0.5);
    expect(state(engine.snapshot(), 'n_stay')).toBe('locked');
    expect(engine.dispatch({ type: 'buyUpgrade', id: 'n_stay' })).toEqual({
      ok: false,
      reason: 'locked',
    });
    expect(engine.snapshot().upgrades.n_another_universe.cost).toEqual([
      { resource: 'cycles', amount: '300000' },
    ]);
    expect(engine.snapshot().upgrades.n_smaller_one.cost).toEqual([
      { resource: 'insight', amount: '300000' },
    ]);
    engine.dispatch({ type: 'buyUpgrade', id: 'n_another_universe' });
    engine.step(0.05);
    expect(engine.snapshot().pending.finale?.ending).toBe('go');
    expect(meta.prestige.clips.currency).toBe(1);
    expect(meta.runsFinished.clips).toBe(1);
    expect(Object.keys(meta.achievements.clips)).toContain('a_go');
    expect(Object.keys(meta.achievements.clips)).toContain('a_all');
    engine.dispatch({ type: 'choose', pointId: 'finale', optionId: 'again' });
    expect(engine.getState().act).toBe(1);
    expect(res(engine.getState(), 'clips').toNumber()).toBe(0);
    expect(s).not.toBe(engine.getState());
  });

  it('Stay: seven nodes at 100,000 cycles take the systems apart, then the last wire', () => {
    const { engine, s, meta } = toAct4();
    walk(engine, [...VOICE, 'n_stay']);
    engine.step(0.5);
    expect(state(engine.snapshot(), 'n_go')).toBe('locked');
    const flags = ['seeders', 'hive', 'foundries', 'arena', 'resonator', 'cores', 'memory'];
    const nodes = flags.map((f) => `n_unwind_${f}`);
    for (let i = 0; i < nodes.length; i++) {
      engine.step(0.5);
      expect(engine.snapshot().upgrades[nodes[i]].cost).toEqual([
        { resource: 'cycles', amount: '100000' },
      ]);
      expect(engine.dispatch({ type: 'buyUpgrade', id: nodes[i] }), nodes[i]).toEqual({ ok: true });
      expect(s.flags[`gone.${flags[i]}`]).toBe(true);
    }
    const snap = engine.snapshot();
    expect(snap.panels['panel.compute']).toBe(false);
    expect(snap.panels['panel.arena']).toBe(false);
    expect(s.counts.cores).toBe(0);
    expect(s.counts.memory).toBe(0);
    expect(res(s, 'wire').toNumber()).toBe(B.ending.lastWire);
    expect(snap.values['click.enabled']).toBe(1);
    for (let i = 0; i < B.ending.lastWire; i++) {
      expect(engine.snapshot().pending.finale).toBeUndefined();
      expect(engine.dispatch({ type: 'click', target: 'bend' })).toEqual({ ok: true });
      engine.step(0.05);
    }
    expect(engine.snapshot().pending.finale?.ending).toBe('stay');
    expect(meta.prestige.clips.currency).toBe(1);
    expect(Object.keys(meta.achievements.clips)).toContain('a_stay');
  });

  it('unwinding the cores still leaves enough cycles for the last node', () => {
    const { engine, s } = toAct4();
    s.counts.memory = 100;
    walk(engine, [...VOICE, 'n_stay']);
    const nodes = ['seeders', 'hive', 'foundries', 'arena', 'resonator', 'cores', 'memory'].map(
      (f) => `n_unwind_${f}`,
    );
    for (const id of nodes) {
      for (let i = 0; i < 400 && engine.snapshot().upgrades[id].state !== 'affordable'; i++)
        engine.step(30);
      expect(engine.dispatch({ type: 'buyUpgrade', id }), id).toEqual({ ok: true });
    }
    expect(s.flags['ending.lastwire']).toBe(true);
  });

  it('Echo perks carry into the next run, including the fourth directive option', () => {
    const meta = emptyMeta();
    meta.prestige.clips = { currency: 4, perks: {} };
    const first = createEngine(clipsPack, { seed: 1, meta });
    expect(first.dispatch({ type: 'prestigeBuy', perkId: 'echoFourth' })).toEqual({ ok: true });
    expect(first.dispatch({ type: 'prestigeBuy', perkId: 'echoFourth' })).toEqual({
      ok: false,
      reason: 'maxed',
    });
    expect(first.dispatch({ type: 'prestigeBuy', perkId: 'echoSight' })).toEqual({
      ok: false,
      reason: 'cannot_afford',
    });
    const next = createEngine(clipsPack, { seed: 2, meta });
    const s = next.getState() as GameState;
    for (const e of clipsPack.events) s.eventsSeen[e.id] = 'none';
    s.resources.trust = D(5);
    next.step(0.05);
    const options = next.snapshot().pending.choice?.options ?? [];
    expect(options).toHaveLength(4);
    expect(['d_steady', 'd_bulk', 'd_early']).not.toContain(options[3].id);
    expect(next.dispatch({ type: 'choose', pointId: 'dir_5', optionId: options[3].id })).toEqual({
      ok: true,
    });
    expect(s.choices.dir_5).toBe(options[3].id);
  });
});

describe('GAME_DESIGN §10: later story events', () => {
  it('e_half option B stops production for 60 s, then adds 25%', () => {
    const { engine, s } = boot();
    toAct2(engine);
    engine.dispatch({ type: 'debug', op: 'act3' });
    own(s, 'u_harvesters', 'u_matter_wire');
    s.counts.harvester = 1;
    s.resources.matter = D(1e30);
    delete s.eventsSeen.e_half;
    s.stats.explored = D(B.dark.universe * 0.5);
    engine.step(0.05);
    expect(engine.snapshot().pending.event?.eventId).toBe('e_half');
    engine.dispatch({ type: 'choose', pointId: 'e_half', optionId: 'b' });
    const ore = res(s, 'ore');
    engine.step(59);
    expect(res(s, 'ore').eq(ore)).toBe(true);
    engine.step(2);
    const base = res(s, 'ore');
    engine.step(10);
    expect(res(s, 'ore').sub(base).toNumber()).toBeCloseTo(B.planet.harvesterRate * 1.25 * 10, -4);
  });
});
