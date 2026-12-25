import { describe, expect, it } from 'vitest';
import { D } from '../../engine/decimal';
import { createEngine } from '../../engine';
import { emptyMeta, res } from '../../engine/state';
import type { GameState } from '../../engine/types';
import {
  adMultiplier,
  arenaEntry,
  B,
  benderMult,
  capacityPerMemory,
  clickAmount,
  demand,
  deskEdge,
  deskUpgradeCost,
  emitterCount,
  firstTrustThreshold,
  foresightMult,
  insightRate,
  pressMult,
  regenPerCore,
  salesPerSecond,
  spoolPriceMult,
  spoolSize,
  unspentTrust,
} from './balance';
import { clipsPack } from './pack';

function fresh(meta = emptyMeta()) {
  const engine = createEngine(clipsPack, { seed: 42, meta, debug: true });
  return { engine, s: engine.getState() as GameState };
}

/** Marks every story event and directive as already answered, so nothing pauses the engine. */
function quiet(s: GameState): void {
  for (const e of clipsPack.events) s.eventsSeen[e.id] = 'none';
  for (const p of clipsPack.choicePoints) s.choices[p.id] = 'none';
}

describe('GAME_DESIGN §3: the Shop', () => {
  it('starts with 1,000 m of wire, price $0.25 and demand 3.2 (shown as 32%)', () => {
    const { engine, s } = fresh();
    expect(res(s, 'wire').toNumber()).toBe(1000);
    expect(demand(s, 0.25)).toBeCloseTo(3.2, 9);
    const snap = engine.snapshot();
    expect(snap.values.price).toBe(0.25);
    expect(snap.values.demand).toBeCloseTo(0.32, 9);
  });

  it('sells 0.07 * demand ^ 2.15 clips per second', () => {
    expect(salesPerSecond(3.2)).toBeCloseTo(0.07 * 3.2 ** 2.15, 12);
    expect(salesPerSecond(3.2)).toBeCloseTo(0.8535, 3);
  });

  it('ad multiplier is 1.1 ^ (adLevel - 1) * adEffect', () => {
    const { s } = fresh();
    expect(adMultiplier(s)).toBe(1);
    s.counts.ads = 3;
    expect(adMultiplier(s)).toBeCloseTo(1.1 ** 3, 12);
    s.upgrades.u_tagline = 1;
    s.upgrades.u_earworm = 1;
    s.upgrades.u_lullaby = 1;
    expect(adMultiplier(s)).toBeCloseTo(1.1 ** 3 * 1.5 * 2 * 5, 9);
  });

  it('a click bends 1 clip from 1 m of wire; sales turn stock into cash at the price', () => {
    const { engine, s } = fresh();
    engine.dispatch({ type: 'click', target: 'bend' });
    expect(res(s, 'clips').toNumber()).toBe(1);
    expect(res(s, 'stock').toNumber()).toBe(1);
    expect(res(s, 'wire').toNumber()).toBe(999);
    engine.step(10);
    expect(res(s, 'stock').toNumber()).toBe(0);
    expect(res(s, 'cash').toNumber()).toBeCloseTo(0.25, 9);
  });

  it('prices move in $0.01 steps with a floor of $0.01', () => {
    const { engine } = fresh();
    engine.dispatch({ type: 'setValue', id: 'price', value: 0.123 });
    expect(engine.snapshot().values.price).toBeCloseTo(0.12, 9);
    engine.dispatch({ type: 'setValue', id: 'price', value: -5 });
    expect(engine.snapshot().values.price).toBeCloseTo(0.01, 9);
  });

  it('costs: AutoBender 3 + 1.1^n, MegaPress 500 * 1.07^n, ads 100 * 2^(level - 1)', () => {
    const { engine, s } = fresh();
    s.resources.cash = D(1e9);
    s.upgrades.u_mega_press = 1;
    s.flags['sales.first'] = true;
    engine.step(0.05);
    const costOf = (id: string) => Number(engine.snapshot().buyables[id].cost[0].amount);
    expect(costOf('autobender')).toBeCloseTo(4, 9);
    expect(costOf('megapress')).toBeCloseTo(500, 9);
    expect(costOf('ads')).toBeCloseTo(100, 9);
    s.counts.autobender = 10;
    s.counts.megapress = 4;
    s.counts.ads = 3;
    expect(costOf('autobender')).toBeCloseTo(3 + 1.1 ** 10, 9);
    expect(costOf('megapress')).toBeCloseTo(500 * 1.07 ** 4, 9);
    expect(costOf('ads')).toBeCloseTo(800, 9);
  });

  it('machines make 1 and 500 clips per second, times their upgrade multipliers', () => {
    const { engine, s } = fresh();
    quiet(s);
    s.resources.wire = D(1e9);
    s.counts.autobender = 4;
    engine.step(10);
    expect(res(s, 'clips').toNumber()).toBeCloseTo(40, 6);
    for (const id of ['u_servo_tuning', 'u_twin_mandrel', 'u_zero_backlash', 'u_fold_geometry'])
      s.upgrades[id] = 1;
    expect(benderMult(s)).toBeCloseTo(1.25 * 1.5 * 1.75 * 6, 9);
    s.counts.autobender = 0;
    s.counts.megapress = 2;
    for (const id of ['u_press_cooling', 'u_press_gang', 'u_press_harmonics']) s.upgrades[id] = 1;
    expect(pressMult(s)).toBeCloseTo(3.75, 9);
    const before = res(s, 'clips').toNumber();
    engine.step(1);
    expect(res(s, 'clips').toNumber() - before).toBeCloseTo(2 * 500 * 3.75, 4);
  });

  it('spool is 1,000 m times wire upgrades, which reveal at the documented sizes', () => {
    const { s } = fresh();
    expect(spoolSize(s)).toBe(1000);
    s.upgrades.u_fine_draw = 1;
    expect(spoolSize(s)).toBe(1500);
    s.upgrades.u_cold_draw = 1;
    expect(spoolSize(s)).toBe(2625);
    s.upgrades.u_lattice_draw = 1;
    expect(spoolSize(s)).toBe(5250);
    s.upgrades.u_foam_core = 1;
    expect(spoolSize(s)).toBe(15750);
    s.upgrades.u_vacuum_draw = 1;
    expect(spoolSize(s)).toBe(157500);
    expect(B.reveal.coldDrawSpool).toBeLessThanOrEqual(1500);
    expect(B.reveal.vacuumDrawSpool).toBeLessThanOrEqual(15750);
  });

  it('unlocks AutoBenders at $3 and Compute at 1,200 clips', () => {
    const { engine, s } = fresh();
    quiet(s);
    expect(engine.snapshot().buyables.autobender.visible).toBe(false);
    s.resources.cash = D(3);
    engine.step(0.05);
    expect(engine.snapshot().buyables.autobender.visible).toBe(true);
    expect(engine.snapshot().panels['panel.compute']).toBeUndefined();
    s.resources.clips = D(1199);
    engine.step(0.05);
    expect(engine.snapshot().panels['panel.compute']).toBeUndefined();
    s.resources.clips = D(1200);
    engine.step(0.05);
    expect(engine.snapshot().panels['panel.compute']).toBe(true);
    expect(engine.snapshot().panels['panel.research']).toBe(true);
  });

  it('opens Compute early when the player is stuck, and offers Wire Advance for 1 trust', () => {
    const { engine, s } = fresh();
    s.resources.wire = D(0);
    engine.step(0.05);
    const snap = engine.snapshot();
    expect(snap.panels['panel.compute']).toBe(true);
    expect(snap.upgrades.f_advance.state).toBe('affordable');
    expect(engine.dispatch({ type: 'buyUpgrade', id: 'f_advance' })).toEqual({ ok: true });
    expect(res(s, 'wire').toNumber()).toBe(1000);
    expect(res(s, 'trust').toNumber()).toBe(1);
    expect(engine.snapshot().upgrades.f_advance.state).toBe('hidden');
  });
});

describe('GAME_DESIGN §4: compute', () => {
  it('starts with 2 trust, 1 core and 1 memory, all spent', () => {
    const { s } = fresh();
    expect(res(s, 'trust').toNumber()).toBe(2);
    expect(s.counts.cores).toBe(1);
    expect(s.counts.memory).toBe(1);
    expect(unspentTrust(s)).toBe(0);
  });

  it('capacity is memory x 1,000 and regeneration 24 per core', () => {
    const { s } = fresh();
    expect(capacityPerMemory(s)).toBe(1000);
    expect(regenPerCore(s)).toBe(24);
  });

  it('insight rate is (log10(c) * c^1.1 + c - 1) / 1.8', () => {
    const { s } = fresh();
    expect(insightRate(s)).toBe(0);
    s.counts.cores = 10;
    expect(insightRate(s)).toBeCloseTo((10 ** 1.1 + 9) / 1.8, 9);
    s.counts.cores = 30;
    expect(insightRate(s)).toBeCloseTo((Math.log10(30) * 30 ** 1.1 + 29) / 1.8, 9);
  });

  it('the first trust threshold is 750 clips, or 500 after "Define working."', () => {
    const { s } = fresh();
    expect(firstTrustThreshold(s)).toBe(750);
    s.eventsSeen.e_first_day = 'b';
    expect(firstTrustThreshold(s)).toBe(500);
  });

  it('desk: edge 0.50 plus 0.01 per goodwill work; level cost floor((n + 1)^2.718 * 100)', () => {
    const { s } = fresh();
    expect(deskEdge(s)).toBe(0.5);
    for (const id of ['u_cure', 'u_accord', 'u_cooling', 'u_small_mercy']) s.upgrades[id] = 1;
    expect(deskEdge(s)).toBeCloseTo(0.54, 9);
    expect(deskUpgradeCost(0)).toBe(100);
    expect(deskUpgradeCost(3)).toBe(Math.floor(4 ** 2.718 * 100));
  });

  it('arena: entry 1,000 + 1,000 per strategy added, 16,000 with Second Guess', () => {
    const { s } = fresh();
    expect(arenaEntry(s).toNumber()).toBe(1000);
    s.upgrades.u_arena_roster = 7;
    expect(arenaEntry(s).toNumber()).toBe(8000);
    s.upgrades.u_second_guess = 1;
    expect(arenaEntry(s).toNumber()).toBe(16000);
    expect(foresightMult(s)).toBe(2);
  });

  it('resonance: 1 emitter, +1 per coil, up to 10', () => {
    const { s } = fresh();
    expect(emitterCount(s)).toBe(0);
    s.upgrades.u_resonator = 1;
    expect(emitterCount(s)).toBe(1);
    s.upgrades.u_resonator_coil = 9;
    expect(emitterCount(s)).toBe(10);
  });
});

describe('GAME_DESIGN §5: directives', () => {
  it('offers three options at trust 5, 10, 20, 35 and 60', () => {
    expect(clipsPack.choicePoints.map((p) => p.id)).toEqual([
      'dir_5',
      'dir_10',
      'dir_20',
      'dir_35',
      'dir_60',
    ]);
    expect(clipsPack.choicePoints.every((p) => p.options.length === 3)).toBe(true);
    const { engine, s } = fresh();
    s.resources.trust = D(5);
    engine.step(0.05);
    expect(engine.snapshot().pending.choice?.pointId).toBe('dir_5');
  });

  it('applies each tier 1 to 4 perk', () => {
    const pick = (optionId: string) => {
      const { s } = fresh();
      s.choices.test = optionId;
      return s;
    };
    expect(clickAmount(pick('d_steady'))).toBe(5);
    expect(spoolPriceMult(pick('d_bulk'))).toBe(0.75);
    expect(regenPerCore(pick('d_overclock'))).toBe(30);
    expect(capacityPerMemory(pick('d_deep'))).toBe(1250);
    const dream = pick('d_daydream');
    dream.counts.cores = 10;
    expect(insightRate(dream)).toBeCloseTo(((10 ** 1.1 + 9) / 1.8) * 1.3, 9);
    expect(demand(pick('d_storefront'), 0.25)).toBeCloseTo(4.8, 9);
    expect(benderMult(pick('d_tolerances'))).toBe(2);
    expect(deskEdge(pick('d_insider'))).toBeCloseTo(0.53, 9);
    expect(foresightMult(pick('d_showman'))).toBe(1.5);
    const poly = pick('d_polymath');
    expect(arenaEntry(poly).toNumber()).toBe(900);
    const cost = clipsPack.upgrades.find((u) => u.id === 'u_servo_tuning')?.cost(0, poly);
    expect(cost?.[0].amount.toNumber()).toBe(675);
  });

  it('Early Riser grants 2,000 cycles when picked', () => {
    const { engine, s } = fresh();
    s.resources.trust = D(5);
    engine.step(0.05);
    engine.dispatch({ type: 'choose', pointId: 'dir_5', optionId: 'd_early' });
    expect(res(s, 'cycles').toNumber()).toBe(2000);
  });
});

describe('GAME_DESIGN §8: echo perks at run start', () => {
  it('copies perks into the run and applies the starting bonuses', () => {
    const meta = emptyMeta();
    meta.prestige.clips = {
      currency: 0,
      perks: { echoDemand: 2, echoInsight: 3, echoHead: 1, echoTrust: 1 },
    };
    const { s } = fresh(meta);
    expect(s.counts.autobender).toBe(3);
    expect(res(s, 'cash').toNumber()).toBe(50);
    expect(res(s, 'trust').toNumber()).toBe(4);
    expect(unspentTrust(s)).toBe(2);
    expect(demand(s, 0.25)).toBeCloseTo(3.2 * 1.2, 9);
    s.counts.cores = 10;
    expect(insightRate(s)).toBeCloseTo(((10 ** 1.1 + 9) / 1.8) * 1.3, 9);
  });
});
