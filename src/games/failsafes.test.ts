import { describe, expect, it } from 'vitest';
import { createEngine } from '../engine';
import { D } from '../engine/decimal';
import { emptyMeta, res } from '../engine/state';
import type { GamePack, GameState } from '../engine/types';
import { clipsPack } from './clips/pack';
import { B as V } from './verdant/balance';
import { verdantPack } from './verdant/pack';

/** LAUNCH_CHECKLIST: every failsafe can be triggered and resolves the stuck state. */
function boot(pack: GamePack, panel: string) {
  const engine = createEngine(pack, { seed: 8, meta: emptyMeta(), debug: true });
  const s = engine.getState() as GameState;
  for (const e of pack.events) s.eventsSeen[e.id] = 'none';
  for (const c of pack.choicePoints) s.choices[c.id] = 'none';
  s.flags[panel] = true;
  return { engine, s };
}
const stateOf = (e: ReturnType<typeof boot>['engine'], id: string) =>
  e.snapshot().upgrades[id]?.state;

describe('IdleClips failsafes', () => {
  it('Rebalance refunds cores and memory as unspent trust', () => {
    const { engine, s } = boot(clipsPack, 'panel.compute');
    s.resources.trust = D(12);
    s.counts.cores = 6;
    s.counts.memory = 5;
    s.resources.insight = D(100_000);
    engine.step(0.1);
    expect(stateOf(engine, 'f_rebalance')).toBe('affordable');
    expect(engine.snapshot().values['compute.unspent']).toBe(1);
    expect(engine.dispatch({ type: 'buyUpgrade', id: 'f_rebalance' })).toEqual({ ok: true });
    engine.step(0.1);
    expect(s.counts.cores).toBe(1);
    expect(s.counts.memory).toBe(1);
    expect(engine.snapshot().values['compute.unspent']).toBe(10);
  });
});

describe('Verdant failsafes', () => {
  it('Ask for Rain refills the water when the vault is dry and broke', () => {
    const { engine, s } = boot(verdantPack, 'panel.mind');
    s.resources.water = D(0);
    s.resources.nursery = D(0);
    s.resources.supplies = D(1);
    engine.step(0.1);
    expect(stateOf(engine, 'vf_rain')).toBe('affordable');
    expect(engine.dispatch({ type: 'buyUpgrade', id: 'vf_rain' })).toEqual({ ok: true });
    expect(res(s, 'water').toNumber()).toBe(V.water.run);
    expect(res(s, 'goodwill').toNumber()).toBe(V.start.goodwill - V.failsafes.rainGoodwill);
    expect(engine.dispatch({ type: 'click', target: 'germinate' }).ok).toBe(true);
    engine.step(0.1);
    expect(stateOf(engine, 'vf_rain')).toBe('hidden');
  });

  it('Regrow refunds roots and rings as goodwill', () => {
    const { engine, s } = boot(verdantPack, 'panel.mind');
    s.resources.goodwill = D(10);
    s.counts.roots = 5;
    s.counts.rings = 4;
    s.resources.dreams = D(V.failsafes.regrowDreams);
    engine.step(0.1);
    expect(stateOf(engine, 'vf_regrow')).toBe('affordable');
    engine.dispatch({ type: 'buyUpgrade', id: 'vf_regrow' });
    engine.step(0.1);
    expect(s.counts.roots).toBe(1);
    expect(s.counts.rings).toBe(1);
    expect(engine.snapshot().values['compute.unspent']).toBe(8);
  });

  it('Take a Cutting relaunches the Sowing when every ark is lost', () => {
    const { engine, s } = boot(verdantPack, 'panel.mind');
    engine.dispatch({ type: 'debug', op: 'act2' });
    engine.dispatch({ type: 'debug', op: 'act3' });
    s.resources.arks = D(0);
    s.resources.biomass = D(0);
    s.counts.rings = 15;
    engine.step(0.1);
    expect(stateOf(engine, 'vf_cutting')).toBe('affordable');
    engine.dispatch({ type: 'buyUpgrade', id: 'vf_cutting' });
    expect(s.counts.rings).toBe(5);
    expect(res(s, 'biomass').gte(V.sowing.launchCost)).toBe(true);
    engine.step(0.1);
    expect(engine.snapshot().buyables.ark?.affordable).toBe(true);
  });

  it('Begin Again restarts the run when sap is deep below zero', () => {
    const { engine, s } = boot(verdantPack, 'panel.mind');
    s.resources.sprouts = D(5000);
    s.resources.sap = D(V.failsafes.rewindSap - 500);
    engine.step(0.05);
    expect(stateOf(engine, 'vf_rewind')).toBe('affordable');
    const resets: string[] = [];
    engine.on('reset', (e) => resets.push(e.reason));
    engine.dispatch({ type: 'buyUpgrade', id: 'vf_rewind' });
    expect(resets).toEqual(['restart']);
    expect(res(engine.getState(), 'sprouts').toNumber()).toBe(0);
  });
});
