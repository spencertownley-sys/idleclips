import { describe, expect, it } from 'vitest';
import { createEngine } from '../../engine';
import { D } from '../../engine/decimal';
import { emptyMeta, emptyState } from '../../engine/state';
import type { GameState } from '../../engine/types';
import {
  B,
  biodiversity,
  canopyMult,
  dreamRate,
  groveCost,
  need,
  seasonAt,
  seasonGrowth,
  seasonTrade,
  speciesCost,
} from './balance';
import { verdantPack } from './pack';
import { dialSweep, optimalDial } from './sim';
import { splitNursery } from './systems/shareDial';

const blank = () => emptyState('verdant', 1) as GameState;

describe('GAME_DESIGN §3: the Vault', () => {
  it('canopy and biodiversity multiply growth', () => {
    const s = blank();
    expect(canopyMult(s)).toBe(1);
    s.resources.canopy = D(999);
    expect(canopyMult(s)).toBeCloseTo(2, 6);
    s.counts.species = 5;
    expect(biodiversity(s)).toBeCloseTo(1.4, 9);
    s.counts.species = 6;
    // A full shelf doubles its own contribution: 1 + 0.08 * 6 * 2.
    expect(biodiversity(s)).toBeCloseTo(1.96, 9);
    s.counts.species = 24;
    expect(biodiversity(s)).toBeCloseTo(4.84, 9);
  });

  it('shares up to Need, plants the rest, and leaves excess in the nursery', () => {
    expect(splitNursery(10, 50, 100)).toEqual({ share: 5, plant: 5, stay: 0 });
    expect(splitNursery(10, 50, 2)).toEqual({ share: 2, plant: 5, stay: 3 });
    expect(splitNursery(10, 0, 100)).toEqual({ share: 0, plant: 10, stay: 0 });
  });

  it('Need follows 0.07 * (3.2 * beacon * needMult) ^ 2.15 * trade', () => {
    const s = blank();
    expect(need(s)).toBeCloseTo(0.07 * 3.2 ** 2.15 * 1.5 ** 0, 9);
    s.counts.beacon = 2;
    expect(need(s)).toBeCloseTo(0.07 * (3.2 * B.share.beaconGrowth ** 2) ** 2.15, 9);
  });

  it('a year is four 90 s seasons with the documented multipliers', () => {
    const s = blank();
    const at = (t: number) => {
      s.systems.seasons = { t, years: 0, allShare: true, allPlant: true, litWinter: true };
      return seasonAt(s).index;
    };
    expect([at(0), at(89), at(90), at(180), at(270), at(359)]).toEqual([0, 0, 1, 2, 3, 3]);
    at(10);
    expect(seasonGrowth(s)).toBe(1.5);
    at(200);
    expect(seasonTrade(s)).toBe(1.5);
    at(300);
    expect(seasonGrowth(s)).toBe(0.5);
  });

  it('the supplies-maximizing dial is higher in autumn than in spring', () => {
    expect(optimalDial(10, 3)).toBe(30);
    expect(optimalDial(10, 30)).toBe(100);
    const s = blank();
    s.systems.seasons = { t: 10, years: 0, allShare: true, allPlant: true, litWinter: true };
    const sweep = dialSweep(s, need(s) * 4.5);
    expect(sweep.autumn - sweep.spring).toBeGreaterThanOrEqual(20);
  });
});

describe('GAME_DESIGN §4: Mind and Library', () => {
  it('species cost ceil(25 * 1.6 ^ i) dreams', () => {
    const s = blank();
    expect(speciesCost(s, 0)).toBe(25);
    expect(speciesCost(s, 11)).toBe(Math.ceil(25 * 1.6 ** 11));
    expect(speciesCost(s, 23)).toBe(Math.ceil(25 * 1.6 ** 23));
  });

  it('dreams follow (log10(roots) * roots ^ 1.1 + roots - 1) / divisor', () => {
    const s = blank();
    s.counts.roots = 10;
    expect(dreamRate(s)).toBeCloseTo((10 ** 1.1 + 9) / B.dreams.divisor, 9);
  });

  it('the library sells species for dreams and the old gardener can make one free', () => {
    const engine = createEngine(verdantPack, { seed: 2, meta: emptyMeta() });
    const s = engine.getState() as GameState;
    s.upgrades.v_library = 1;
    s.resources.dreams = D(30);
    expect(engine.dispatch({ type: 'buy', id: 'species', amount: 1 }).ok).toBe(true);
    expect(s.counts.species).toBe(1);
    expect(engine.dispatch({ type: 'buy', id: 'species', amount: 1 }).ok).toBe(false);
    s.flags['library.free'] = true;
    expect(engine.dispatch({ type: 'buy', id: 'species', amount: 1 }).ok).toBe(true);
    expect(s.counts.species).toBe(2);
    expect(s.resources.dreams.toNumber()).toBe(5);
  });
});

describe('GAME_DESIGN §6 to §7', () => {
  it('grove prices step down in growth as documented', () => {
    expect(groveCost(0).toNumber()).toBe(1e8);
    expect(groveCost(1).toNumber()).toBe(1e9);
    expect(groveCost(2).div(groveCost(1)).toNumber()).toBeCloseTo(9, 9);
    expect(groveCost(13).div(groveCost(12)).toNumber()).toBeCloseTo(1.5, 9);
    expect(groveCost(100).div(groveCost(99)).toNumber()).toBeCloseTo(1.1, 9);
  });

  it('debug jumps reach every act and the Sowing refunds machines', () => {
    const engine = createEngine(verdantPack, { seed: 4, meta: emptyMeta(), debug: true });
    const s = engine.getState() as GameState;
    for (const e of verdantPack.events) s.eventsSeen[e.id] = 'none';
    for (const c of verdantPack.choicePoints) s.choices[c.id] = 'none';
    engine.dispatch({ type: 'debug', op: 'act2' });
    expect(s.act).toBe(2);
    s.counts.engine = 10;
    engine.dispatch({ type: 'debug', op: 'act3' });
    expect(s.act).toBe(3);
    expect(s.counts.engine).toBe(0);
    engine.dispatch({ type: 'debug', op: 'act4' });
    expect(s.act).toBe(4);
  });
});
