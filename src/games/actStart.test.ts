import { describe, expect, it } from 'vitest';
import { D } from '../engine/decimal';
import { createEngine } from '../engine';
import { res } from '../engine/state';
import { enterAct2 as clipsAct2 } from './clips/acts';
import { B as clips } from './clips/balance';
import { clipsPack } from './clips/pack';
import { enterAct2 as verdantAct2 } from './verdant/acts';
import { B as verdant } from './verdant/balance';
import { verdantPack } from './verdant/pack';

// Enough for one of each Act 2 machine, or a quick Act 1 would leave nothing to grow from.
describe.each([
  ['clips', clipsPack, clipsAct2, 'clips', 'spare', clips.planet.startSpare],
  ['verdant', verdantPack, verdantAct2, 'sprouts', 'biomass', verdant.thaw.startBiomass],
] as const)('%s Act 2 start', (_, pack, enter, made, stock, floor) => {
  it.each([
    [1000, floor],
    [floor * 5, floor * 5],
  ])('carries %d over as at least the minimum', (amount, expected) => {
    const s = createEngine(pack, { seed: 1 }).getState();
    s.resources[made] = D(amount);
    enter(s);
    expect(res(s, stock).toNumber()).toBe(expected);
  });
});
