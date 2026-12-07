import { describe, expect, it } from 'vitest';
import { createEngine } from '../index';
import { addStat, count, res } from '../state';
import { makeTestPack } from '../testing/testPack';
import type { GameState } from '../types';
import { goals, type GoalView } from './goals';
import { opportunities, type OpportunitiesSlice, type OpportunityView } from './opportunities';

/** The test pack's click adds a unit; this module also counts clicks, as `generators` does. */
const clickCounter = {
  id: 'clickCounter',
  init() {},
  step() {},
  handle(s: GameState, action: { type: string }) {
    if (action.type === 'click') addStat(s, 'clicks', 1);
    return undefined;
  },
};

function boot(gapSeconds: [number, number] = [10, 20]) {
  const module = opportunities({
    firstAfter: 5,
    gap: gapSeconds,
    enabled: () => true,
    defs: [
      {
        id: 'o_count',
        title: 'Hand batch',
        text: 'Click {n} times in {s} s.',
        acts: [1],
        kind: 'count',
        counter: { stat: 'clicks' },
        factor: 5,
        duration: 10,
        reward: () => ({ resource: 'units', amount: 100, text: '100 units' }),
      },
    ],
  });
  const engine = createEngine(makeTestPack([clickCounter, module]), { seed: 42 });
  return { engine, s: engine.getState() as GameState };
}

const view = (e: ReturnType<typeof boot>['engine']) =>
  e.snapshot().minigames.opportunities as OpportunityView | null;

describe('opportunities', () => {
  it('offers a challenge after the first wait, and pays when it is met in time', () => {
    const { engine, s } = boot();
    engine.step(4);
    expect(view(engine)).toBeNull();
    engine.step(1.5);
    const offer = view(engine);
    expect(offer?.title).toBe('Hand batch');
    expect(offer?.need).toBe(5);
    expect(engine.snapshot().texts['opportunities.key']).toBe(offer?.key);
    const before = res(s, 'units').toNumber();
    addStat(s, 'clicks', 5);
    engine.step(0.1);
    expect(view(engine)).toBeNull();
    expect(res(s, 'units').toNumber() - before).toBeGreaterThanOrEqual(100);
    expect((s.systems.opportunities as OpportunitiesSlice).won).toBe(1);
  });

  it('expires unpaid when time runs out, then offers another after the gap', () => {
    const { engine, s } = boot();
    engine.step(5.5);
    expect(view(engine)).not.toBeNull();
    engine.step(10.5);
    expect(view(engine)).toBeNull();
    const st = s.systems.opportunities as OpportunitiesSlice;
    expect(st.missed).toBe(1);
    const wait = st.next - s.time;
    expect(wait).toBeGreaterThanOrEqual(9.5);
    expect(wait).toBeLessThanOrEqual(20);
    engine.step(wait + 0.2);
    expect(view(engine)).not.toBeNull();
  });

  it('uses its own random stream, so it never shifts the game seed', () => {
    const a = boot();
    const b = createEngine(makeTestPack([clickCounter]), { seed: 42 });
    a.engine.step(60);
    b.step(60);
    expect(a.s.seed).toBe((b.getState() as GameState).seed);
  });
});

describe('goals', () => {
  it('shows the first unfinished goal of the current act', () => {
    const module = goals({
      goals: [
        {
          id: 'g_one',
          acts: [1],
          text: 'Make 10 units',
          unit: 'units',
          progress: (s) => [res(s, 'units').toNumber(), 10],
          done: (s) => res(s, 'units').gte(10),
        },
        {
          id: 'g_two',
          acts: [1],
          text: 'Build a machine',
          progress: (s) => [count(s, 'machine'), 1],
          done: (s) => count(s, 'machine') >= 1,
        },
        { id: 'g_later', acts: [2], text: 'Later', progress: () => [0, 1], done: () => false },
      ],
    });
    const engine = createEngine(makeTestPack([module]), { seed: 1 });
    const goal = () => engine.snapshot().minigames.goals as GoalView | null;
    engine.dispatch({ type: 'click', target: 'x' });
    expect(goal()).toMatchObject({ id: 'g_one', have: 1, need: 10, fraction: 0.1, unit: 'units' });
    const s = engine.getState() as GameState;
    s.resources.units = res(s, 'units').add(20);
    expect(goal()?.id).toBe('g_two');
    s.counts.machine = 1;
    expect(goal()).toBeNull();
  });
});

describe('flavor', () => {
  it('posts each milestone once and cycles ambient lines without repeats', async () => {
    const { flavor } = await import('./flavor');
    const module = flavor({
      firstAfter: 2,
      every: [3, 3],
      lines: { 1: ['one', 'two', 'three'] },
      milestones: [{ resource: 'units', at: 5, text: 'five units' }],
    });
    const engine = createEngine(makeTestPack([module]), { seed: 3 });
    const s = engine.getState() as GameState;
    const log = () => s.log.map((l) => l.text);
    s.resources.units = res(s, 'units').add(10);
    engine.step(0.1);
    engine.step(0.1);
    expect(log().filter((t) => t === 'five units')).toHaveLength(1);
    engine.step(9);
    const ambient = log().filter((t) => ['one', 'two', 'three'].includes(t));
    expect(ambient).toHaveLength(3);
    expect(new Set(ambient).size).toBe(3);
    const plain = createEngine(makeTestPack(), { seed: 3 });
    plain.step(9.2);
    expect(s.seed).toBe((plain.getState() as GameState).seed);
  });
});
