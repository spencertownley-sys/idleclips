import { describe, expect, it } from 'vitest';
import { createEngine } from '../../engine';
import { clipsPack } from './pack';
import { B } from './balance';
import { res } from '../../engine/state';
import type { GameState } from '../../engine/types';
import type { FrenzySlice, FrenzyView } from '../../engine/modules/frenzy';

function game() {
  const engine = createEngine(clipsPack, { seed: 4 });
  const s = engine.getState() as GameState;
  s.counts.autobender = 1;
  // Story cards would pause the clock part way through a run.
  for (const e of clipsPack.events) s.eventsSeen[e.id] = 'a';
  const view = () => engine.snapshot().minigames.frenzy as FrenzyView | null;
  const run = (seconds: number) => {
    for (let t = 0; t < seconds; t += 0.05) engine.step(0.05);
  };
  const press = (target: string) => engine.dispatch({ type: 'click', target });
  /** Story cards pause the clock, so the wait for the first offer is skipped. */
  const offer = () => {
    run(0.05);
    (s.systems.frenzy as FrenzySlice).next = 0;
    run(0.1);
  };
  return { engine, s, view, run, press, offer };
}

describe('clip rush', () => {
  it('is offered after a while, and lapses if ignored', () => {
    const { view, run, offer } = game();
    expect(view()).toBe(null);
    offer();
    expect(view()?.phase).toBe('offer');
    run(B.frenzy.offerSeconds + 1);
    expect(view()).toBe(null);
  });

  it('pays each caught item once, then ends', () => {
    const { s, view, run, press, offer } = game();
    offer();
    expect(press('frenzy.start')).toEqual({ ok: true });
    run(0.1);
    const item = view()!.items[0];
    const before = res(s, 'clips').toNumber();
    expect(press(`frenzy:${item.id}`)).toEqual({ ok: true });
    expect(res(s, 'clips').toNumber()).toBeGreaterThanOrEqual(before + item.value);
    expect(press(`frenzy:${item.id}`).ok).toBe(false);
    run(B.frenzy.duration + 1);
    expect(view()).toBe(null);
    expect(press('frenzy.start').ok).toBe(false);
  });
});
