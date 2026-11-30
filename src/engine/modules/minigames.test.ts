import { describe, expect, it } from 'vitest';
import { D } from '../decimal';
import { createEngine } from '../index';
import { createSeededRng } from '../rng';
import { emptyState, res } from '../state';
import { makeTestPack } from '../testing/testPack';
import type { GamePack, GameState } from '../types';
import { market, moveDelta, type MarketSlice, type MarketView } from './market';
import { pulseYield, resonance, waveSum, type ResonanceSlice } from './resonance';
import {
  beatenBy,
  chooseMove,
  placeOf,
  playTournament,
  tournament,
  type PayoffGrid,
  type StrategyDef,
  type StrategyRule,
  type TournamentSlice,
  type TournamentView,
} from './tournament';

const RULES: StrategyRule[] = [
  'coin',
  'alwaysA',
  'alwaysB',
  'grab',
  'gift',
  'hedge',
  'mirror',
  'counter',
];
const STRATEGIES: StrategyDef[] = RULES.map((rule) => ({
  id: rule,
  name: rule.toUpperCase(),
  rule,
  blurb: '',
}));
const EMITTERS = [5, 7, 3.7, 9.1, 4.3, 6.1, 8.3, 2.9, 11.3, 5.9].map((period, i) => ({
  frequency: (2 * Math.PI) / period,
  phase: i,
}));

function makePack(): GamePack {
  const base = makeTestPack();
  return {
    ...base,
    resources: ['cash', 'cycles', 'foresight'].map((id) => ({ id, name: id, icon: id, acts: [1] })),
    buyables: [],
    panels: [],
    systems: [
      market({
        currency: 'cash',
        upgradeCurrency: 'foresight',
        risks: [
          { id: 'low', label: 'Low', divisor: 7 },
          { id: 'med', label: 'Medium', divisor: 5 },
          { id: 'high', label: 'High', divisor: 1 },
        ],
        defaultRisk: 0,
        maxPositions: 5,
        openChance: 0.25,
        moveInterval: 2.5,
        moveChance: 0.6,
        edge: (s) => (s.flags.rigged ? 1 : s.flags.doomed ? -1 : 0.5),
        edgePerLevel: 0.01,
        sellAfterMoves: 5,
        sellChance: 0.3,
        priceMin: 10,
        priceMax: 300,
        upgradeCost: (level) => Math.floor((level + 1) ** 2.718 * 100),
        unlocked: () => true,
        symbols: ['AAA', 'BBB', 'CCC'],
        withdrawnStat: 'withdrawn',
        bustFlag: 'bust',
      }),
      tournament({
        entryCurrency: 'cycles',
        prize: 'foresight',
        strategies: STRATEGIES,
        roster: (s) => 1 + (s.upgrades.roster ?? 0),
        entryCost: (s) => (s.upgrades.guess ? 16000 : 1000 + 1000 * (s.upgrades.roster ?? 0)),
        prizeMultiplier: (s) => (s.upgrades.guess ? 2 : 1),
        placementBonus: (s) => (s.upgrades.fav ? [50000, 30000, 20000] : null),
        rounds: 10,
        payoffMin: 1,
        payoffMax: 10,
        runSeconds: 4,
        autoDelay: 2,
        autoUnlocked: (s) => !!s.upgrades.auto,
        unlocked: () => true,
      }),
      resonance({
        resource: 'cycles',
        emitters: EMITTERS,
        active: (s) => 1 + (s.upgrades.coil ?? 0),
        gain: 360,
        gainMultiplier: (s) => (s.flags.tuned ? 1.5 : 1),
        lossMultiplier: (s) => (s.flags.tuned ? 0.5 : 1),
        cooldown: 0.3,
        unlocked: () => true,
      }),
    ],
    initialState() {
      const s = emptyState('clips', 777);
      s.resources.cash = D(0);
      s.resources.cycles = D(0);
      s.resources.foresight = D(0);
      return s;
    },
  };
}

const mutable = (engine: ReturnType<typeof createEngine>) => engine.getState() as GameState;

describe('market desk', () => {
  it('computes the move size as ceil(random * price / (4 * riskDiv))', () => {
    expect(moveDelta(1, 100, 1)).toBe(25);
    expect(moveDelta(0.5, 100, 5)).toBe(2.5);
    expect(moveDelta(0.001, 70, 7)).toBe(0.01);
  });

  it('prices desk levels at floor((level + 1) ^ 2.718 * 100) foresight', () => {
    const engine = createEngine(makePack(), { seed: 1 });
    const s = mutable(engine);
    const view = () => engine.snapshot().minigames.market as MarketView;
    expect(view().upgradeCost).toBe(100);
    s.resources.foresight = D(1000);
    expect(engine.dispatch({ type: 'minigame', game: 'market', op: 'upgrade' })).toEqual({
      ok: true,
    });
    expect(view().upgradeCost).toBe(Math.floor(2 ** 2.718 * 100));
    expect(view().edge).toBeCloseTo(0.51, 9);
    expect(res(s, 'foresight').toNumber()).toBe(900);
  });

  it('moves deposits in and out and keeps money conserved while idle', () => {
    const engine = createEngine(makePack(), { seed: 1 });
    const s = mutable(engine);
    s.resources.cash = D(1000);
    expect(
      engine.dispatch({ type: 'minigame', game: 'market', op: 'deposit', args: { fraction: 0.5 } })
        .ok,
    ).toBe(true);
    expect(res(s, 'cash').toNumber()).toBe(500);
    const st = s.systems.market as MarketSlice;
    expect(st.balance).toBe(500);
    expect(engine.dispatch({ type: 'minigame', game: 'market', op: 'withdraw' }).ok).toBe(true);
    expect(res(s, 'cash').toNumber()).toBe(1000);
    expect(s.stats.withdrawn.toNumber()).toBe(500);
    expect(engine.dispatch({ type: 'minigame', game: 'market', op: 'withdraw' })).toEqual({
      ok: false,
      reason: 'cannot_afford',
    });
  });

  it('opens at most 5 positions, sized by the risk divisor', () => {
    const engine = createEngine(makePack(), { seed: 3 });
    const s = mutable(engine);
    s.resources.cash = D(7000);
    engine.dispatch({ type: 'minigame', game: 'market', op: 'deposit', args: { fraction: 1 } });
    const st = s.systems.market as MarketSlice;
    let firstBudget = 0;
    for (let i = 0; i < 2000 && st.positions.length === 0; i++) engine.step(0.05);
    firstBudget = 7000 - st.balance;
    expect(firstBudget).toBe(1000);
    engine.step(600);
    expect(st.positions.length).toBeLessThanOrEqual(5);
    expect(st.positions.every((p) => p.divisor === 7)).toBe(true);
  });

  it('gains with a perfect edge, and busts with a hopeless one', () => {
    const up = createEngine(makePack(), { seed: 5 });
    const us = mutable(up);
    us.flags.rigged = true;
    us.resources.cash = D(1000);
    up.dispatch({ type: 'minigame', game: 'market', op: 'risk', args: { risk: 2 } });
    up.dispatch({ type: 'minigame', game: 'market', op: 'deposit' });
    up.step(300);
    expect((up.snapshot().minigames.market as MarketView).total).toBeGreaterThan(1000);
    expect(us.flags.bust).toBeUndefined();

    const down = createEngine(makePack(), { seed: 5 });
    const ds = mutable(down);
    ds.flags.doomed = true;
    ds.resources.cash = D(1000);
    down.dispatch({ type: 'minigame', game: 'market', op: 'risk', args: { risk: 2 } });
    down.dispatch({ type: 'minigame', game: 'market', op: 'deposit' });
    down.step(600);
    expect((down.snapshot().minigames.market as MarketView).total).toBeLessThan(500);
    expect(ds.flags.bust).toBe(true);
  });
});

describe('tournament', () => {
  // Row payoffs: A/A 3, A/B 0, B/A 5, B/B 1. A classic dilemma.
  const grid: PayoffGrid = [
    [
      [3, 3],
      [0, 5],
    ],
    [
      [5, 0],
      [1, 1],
    ],
  ];
  const rng = createSeededRng(1);
  const rowSeat = {
    mine: [
      [3, 0],
      [5, 1],
    ] as [[number, number], [number, number]],
    theirs: [
      [3, 5],
      [0, 1],
    ] as [[number, number], [number, number]],
  };

  it('follows each strategy rule', () => {
    expect(chooseMove('alwaysA', rowSeat, 1, rng)).toBe(0);
    expect(chooseMove('alwaysB', rowSeat, 0, rng)).toBe(1);
    expect(chooseMove('grab', rowSeat, 0, rng)).toBe(1); // own best payoff 5 is in B
    expect(chooseMove('gift', rowSeat, 0, rng)).toBe(0); // their best payoff 5 is in A
    expect(chooseMove('hedge', rowSeat, 0, rng)).toBe(1); // worst case 1 beats worst case 0
    expect(chooseMove('mirror', rowSeat, 1, rng)).toBe(1);
    expect(chooseMove('mirror', rowSeat, 0, rng)).toBe(0);
    expect(chooseMove('counter', rowSeat, 0, rng)).toBe(1);
  });

  it('scores a round robin of 10 rounds per pairing', () => {
    // ALWAYS-A vs ALWAYS-B on the dilemma grid.
    const scores = playTournament(grid, ['alwaysA', 'alwaysB'], 10, rng);
    // A: self 30, as row vs B 0, as column vs B 0. B: self 10, as column 50, as row 50.
    expect(scores).toEqual([30, 110]);
    expect(placeOf(scores, 1)).toBe(1);
    expect(placeOf(scores, 0)).toBe(2);
    expect(beatenBy(scores, 1)).toBe(1);
    expect(beatenBy(scores, 0)).toBe(0);
  });

  it('charges the entry, pays backedScore x mult x max(1, beaten) after the run', () => {
    const engine = createEngine(makePack(), { seed: 11 });
    const s = mutable(engine);
    s.upgrades.roster = 7;
    s.resources.cycles = D(10000);
    engine.step(0.05);
    const st = s.systems.tournament as TournamentSlice;
    expect(st.grid).not.toBeNull();
    expect((engine.snapshot().minigames.tournament as TournamentView).entry).toBe('8000');
    engine.dispatch({ type: 'minigame', game: 'tournament', op: 'back', args: { index: 3 } });
    expect(engine.dispatch({ type: 'minigame', game: 'tournament', op: 'run' })).toEqual({
      ok: true,
    });
    expect(res(s, 'cycles').toNumber()).toBe(2000);
    expect(res(s, 'foresight').toNumber()).toBe(0);
    expect(engine.dispatch({ type: 'minigame', game: 'tournament', op: 'run' }).ok).toBe(false);
    const scores = st.scores.slice();
    const expected = scores[3] * Math.max(1, beatenBy(scores, 3));
    engine.step(4.1);
    expect(st.phase).toBe('idle');
    expect(res(s, 'foresight').toNumber()).toBe(expected);
    expect(st.runs).toBe(1);
  });

  it('applies the multiplier, fixed entry and placement bonus perks', () => {
    const engine = createEngine(makePack(), { seed: 11 });
    const s = mutable(engine);
    s.upgrades.roster = 7;
    s.upgrades.guess = 1;
    s.upgrades.fav = 1;
    s.resources.cycles = D(16000);
    engine.step(0.05);
    engine.dispatch({ type: 'minigame', game: 'tournament', op: 'run' });
    expect(res(s, 'cycles').toNumber()).toBe(0);
    const st = s.systems.tournament as TournamentSlice;
    const place = placeOf(st.scores, 0);
    const bonus = place <= 3 ? [50000, 30000, 20000][place - 1] : 0;
    engine.step(4.1);
    expect(res(s, 'foresight').toNumber()).toBe(st.last ? st.last.amount : -1);
    expect(st.last?.amount).toBe(st.scores[0] * 2 * Math.max(1, beatenBy(st.scores, 0)) + bonus);
  });

  it('reruns automatically once unlocked and survives a save mid-run', () => {
    const engine = createEngine(makePack(), { seed: 11 });
    const s = mutable(engine);
    s.resources.cycles = D(5000);
    expect(engine.dispatch({ type: 'toggle', id: 'tournament.auto', on: true })).toEqual({
      ok: false,
      reason: 'locked',
    });
    s.upgrades.auto = 1;
    engine.dispatch({ type: 'toggle', id: 'tournament.auto', on: true });
    engine.step(3);
    const st = s.systems.tournament as TournamentSlice;
    expect(st.phase).toBe('running');
    const copy = createEngine(makePack(), { save: JSON.parse(JSON.stringify(engine.serialize())) });
    engine.step(30);
    copy.step(30);
    expect(st.runs).toBeGreaterThanOrEqual(4);
    expect(res(copy.getState(), 'foresight').eq(res(s, 'foresight'))).toBe(true);
  });
});

describe('resonance', () => {
  it('sums active emitters and converts with ceil(sum * 360)', () => {
    expect(pulseYield(1, 360)).toBe(360);
    expect(pulseYield(0.5001, 360)).toBe(181);
    expect(pulseYield(-0.5, 360)).toBe(-180);
    expect(pulseYield(8.4, 360)).toBe(3024);
    expect(pulseYield(1, 360, 1.5, 0.5)).toBe(540);
    expect(pulseYield(-1, 360, 1.5, 0.5)).toBe(-180);
    const sum = waveSum(2, EMITTERS, 3);
    expect(sum).toBeCloseTo(
      Math.sin((2 * 2 * Math.PI) / 5) +
        Math.sin((2 * 2 * Math.PI) / 7 + 1) +
        Math.sin((2 * 2 * Math.PI) / 3.7 + 2),
      9,
    );
    expect(Math.abs(waveSum(123.4, EMITTERS, 10))).toBeLessThanOrEqual(10);
  });

  it('a pulse adds or removes cycles, can go negative, and has a cooldown', () => {
    const engine = createEngine(makePack(), { seed: 1 });
    const s = mutable(engine);
    engine.step(1.25); // sin(2 pi * 1.25 / 5) = 1
    expect(engine.dispatch({ type: 'minigame', game: 'resonance', op: 'pulse' })).toEqual({
      ok: true,
    });
    expect(res(s, 'cycles').toNumber()).toBe(360);
    expect(engine.dispatch({ type: 'minigame', game: 'resonance', op: 'pulse' })).toEqual({
      ok: false,
      reason: 'locked',
    });
    engine.step(2.5); // t = 3.75: sin = -1
    engine.dispatch({ type: 'minigame', game: 'resonance', op: 'pulse' });
    engine.step(5);
    engine.dispatch({ type: 'minigame', game: 'resonance', op: 'pulse' });
    expect(res(s, 'cycles').toNumber()).toBe(360 - 360 - 360);
    const st = s.systems.resonance as ResonanceSlice;
    expect(st.best).toBe(360);
    expect(st.worst).toBe(-360);
    expect(st.pulses).toBe(3);
  });
});
