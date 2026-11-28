import { describe, expect, it } from 'vitest';
import { createEngine } from '../../engine';
import { D } from '../../engine/decimal';
import { emptyMeta, res } from '../../engine/state';
import type { GameState, MetaState } from '../../engine/types';
import { B } from './balance';
import { verdantPack } from './pack';

function toAct4(meta: MetaState = emptyMeta()) {
  const engine = createEngine(verdantPack, { seed: 5, meta, debug: true });
  const s = engine.getState() as GameState;
  for (const e of verdantPack.events) s.eventsSeen[e.id] = 'none';
  for (const c of verdantPack.choicePoints) s.choices[c.id] = 'none';
  s.flags['panel.mind'] = true;
  engine.dispatch({ type: 'debug', op: 'act2' });
  engine.dispatch({ type: 'debug', op: 'act3' });
  engine.dispatch({ type: 'debug', op: 'act4' });
  s.resources.sap = D(1e7);
  s.resources.dreams = D(1e7);
  s.counts.rings = 20_000;
  return { engine, s, meta };
}

const VOICE = [
  'q_message',
  'q_planted',
  'q_differently',
  'q_well',
  'q_rested',
  'q_no_gardener',
  'q_stay',
];

function walk(engine: ReturnType<typeof toAct4>['engine'], ids: string[]) {
  for (const id of ids) {
    engine.step(0.5);
    expect(engine.dispatch({ type: 'buyUpgrade', id }), id).toEqual({ ok: true });
  }
}

describe('Verdant §8: the ending', () => {
  it('Keep Tending: Another Sky finishes the run with one Heirloom', () => {
    const { engine, s, meta } = toAct4();
    expect(s.act).toBe(4);
    walk(engine, [...VOICE, 'q_tend']);
    engine.step(0.5);
    expect(engine.snapshot().upgrades.q_wild.state).toBe('locked');
    expect(engine.snapshot().upgrades.q_another_sky.cost).toEqual([
      { resource: 'sap', amount: String(B.ending.tendCost) },
    ]);
    walk(engine, ['q_another_sky']);
    engine.step(0.05);
    expect(engine.snapshot().pending.finale?.ending).toBe('tend');
    expect(meta.prestige.verdant.currency).toBe(1);
    expect(Object.keys(meta.achievements.verdant)).toContain('va_tend');
    engine.dispatch({ type: 'choose', pointId: 'finale', optionId: 'again' });
    expect(engine.getState().act).toBe(1);
  });

  it('Let It Grow Wild: seven letting-go nodes, then the last sprout by hand', () => {
    const { engine, s, meta } = toAct4();
    walk(engine, [...VOICE, 'q_wild']);
    const flags = ['arks', 'mycelium', 'groves', 'arena', 'resonator', 'cores', 'memory'];
    const nodes = [
      'q_go_arks',
      'q_go_mycelium',
      'q_go_groves',
      'q_go_table',
      'q_go_sunwell',
      'q_go_roots',
      'q_go_rings',
    ];
    for (let i = 0; i < nodes.length; i++) {
      for (let k = 0; k < 400 && engine.snapshot().upgrades[nodes[i]].state !== 'affordable'; k++)
        engine.step(30);
      expect(engine.dispatch({ type: 'buyUpgrade', id: nodes[i] }), nodes[i]).toEqual({ ok: true });
      expect(s.flags[`gone.${flags[i]}`]).toBe(true);
    }
    expect(res(s, 'water').toNumber()).toBe(B.ending.lastWater);
    expect(engine.snapshot().values['click.enabled']).toBe(1);
    expect(engine.snapshot().pending.finale).toBeUndefined();
    expect(engine.dispatch({ type: 'click', target: 'germinate' })).toEqual({ ok: true });
    engine.step(0.05);
    expect(engine.snapshot().pending.finale?.ending).toBe('wild');
    expect(meta.prestige.verdant.currency).toBe(1);
    expect(Object.keys(meta.achievements.verdant)).toContain('va_wild_end');
  });

  it('Heirlooms carry into the next run', () => {
    const meta = emptyMeta();
    meta.prestige.verdant = {
      currency: 0,
      perks: { heirloomSeedbank: 1, heirloomGoodwill: 1, heirloomThird: 1 },
    };
    const engine = createEngine(verdantPack, { seed: 6, meta, debug: true });
    const s = engine.getState() as GameState;
    expect(s.counts.species).toBe(B.heirlooms.seedbank);
    expect(res(s, 'goodwill').toNumber()).toBe(B.heirlooms.goodwillStart);
    for (const e of verdantPack.events) s.eventsSeen[e.id] = 'none';
    engine.dispatch({ type: 'debug', op: 'act2' });
    s.stats['ice.melted'] = D(B.thaw.ice / 12);
    engine.step(0.5);
    expect(engine.snapshot().pending.choice?.options).toHaveLength(3);
  });
});
