import { describe, expect, it } from 'vitest';
import { createEngine } from '../../engine';
import { D } from '../../engine/decimal';
import { res } from '../../engine/state';
import type { GameState } from '../../engine/types';
import type { ProbesView } from '../../engine/modules/probes';
import { enterAct2, enterAct3 } from './acts';
import { clipsPack } from './pack';

function dark() {
  const engine = createEngine(clipsPack, { seed: 5 });
  const s = engine.getState() as GameState;
  enterAct2(s);
  enterAct3(s);
  return { engine, s };
}

describe('Act 3 safety nets', () => {
  it('keeps the Unbent within half the fleet, even in an old save', () => {
    const { engine, s } = dark();
    s.resources.seeders = D(1e9);
    s.resources.unbent = D(1e30);
    engine.step(0.05);
    expect(res(s, 'unbent').toNumber()).toBeLessThanOrEqual(res(s, 'seeders').toNumber() * 0.51);
  });

  it('destroys three quarters of the Unbent with a picket line', () => {
    const { engine, s } = dark();
    s.resources.seeders = D(1e9);
    s.resources.unbent = D(1e8);
    s.resources.spare = D(1e18);
    expect(engine.dispatch({ type: 'buy', id: 'picket', amount: 1 })).toEqual({ ok: true });
    expect(res(s, 'unbent').toNumber()).toBeCloseTo(2.5e7, -3);
    expect(engine.dispatch({ type: 'buy', id: 'picket', amount: 1 }).ok).toBe(false);
  });

  it('has Arms from the start, and u_arms adds two levels', () => {
    const { engine, s } = dark();
    const arms = () =>
      (engine.snapshot().minigames.probes as ProbesView).stats.find((x) => x.id === 'arms')!;
    expect(arms().locked).toBe(false);
    const before = arms().bonus;
    s.upgrades.u_arms = 1;
    engine.step(0.05);
    expect(arms().bonus).toBe(before + 2);
  });

  it('offers Regroup only after a real loss, and it restores the fleet', () => {
    const { engine, s } = dark();
    const state = () => engine.snapshot().upgrades.f_regroup.state;
    s.resources.seeders = D(1);
    engine.step(0.05);
    expect(state()).toBe('hidden');
    s.stats['lost.hazard'] = D(5000);
    s.resources.unbent = D(1e5);
    expect(state()).toBe('affordable');
    expect(engine.dispatch({ type: 'buyUpgrade', id: 'f_regroup' })).toEqual({ ok: true });
    expect(res(s, 'seeders').toNumber()).toBeGreaterThanOrEqual(1e6);
    expect(res(s, 'unbent').toNumber()).toBe(0);
    expect(state()).toBe('hidden');
  });
});
