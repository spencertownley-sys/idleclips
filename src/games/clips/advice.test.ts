import { describe, expect, it } from 'vitest';
import { createEngine } from '../../engine';
import { D } from '../../engine/decimal';
import type { AdviceView } from '../../engine/modules/advisor';
import type { GameState } from '../../engine/types';
import { enterAct2, enterAct3 } from './acts';
import { clipsPack } from './pack';

function game() {
  const engine = createEngine(clipsPack, { seed: 9 });
  const s = engine.getState() as GameState;
  const tip = () => (engine.snapshot().minigames.advisor as AdviceView | null)?.id ?? null;
  return { engine, s, tip };
}

describe('advice', () => {
  it('says nothing special at the start, then warns about wire', () => {
    const { s, tip } = game();
    expect(tip()).toBe(null);
    s.counts.autobender = 1;
    s.resources.wire = D(0);
    expect(tip()).toBe('wire');
  });

  it('explains why nothing is being explored in the Dark', () => {
    const { s, tip } = game();
    enterAct2(s);
    enterAct3(s);
    s.systems.probes = {
      trust: 6,
      capBought: 0,
      points: { shielding: 3, replication: 2, speed: 1 },
    };
    expect(tip()).toBe('explore');
    s.systems.probes = { trust: 6, capBought: 0, points: { replication: 6 } };
    expect(tip()).toBe('shielding');
  });
});
