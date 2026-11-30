import { D, type DecimalSource } from '../decimal';
import { addRes, res, sys } from '../state';
import type { ActionResult, GameState, Rng, SystemModule } from '../types';

export type StrategyRule =
  'coin' | 'alwaysA' | 'alwaysB' | 'grab' | 'gift' | 'hedge' | 'mirror' | 'counter';

export interface StrategyDef {
  id: string;
  name: string;
  rule: StrategyRule;
  /** One-line rule text shown on the tile. */
  blurb: string;
}

/** `grid[rowMove][colMove] = [payoff to the row player, payoff to the column player]`. */
export type PayoffGrid = [
  [[number, number], [number, number]],
  [[number, number], [number, number]],
];

export interface TournamentConfig {
  id?: string;
  /** Paid to enter. */
  entryCurrency: string;
  /** Won by the backed strategy. */
  prize: string;
  /** All strategies, in unlock order. */
  strategies: StrategyDef[];
  /** How many of them are in play. */
  roster(s: GameState): number;
  entryCost(s: GameState): DecimalSource;
  prizeMultiplier(s: GameState): number;
  /** Bonus for 1st, 2nd, 3rd place, or null when the perk is not owned. */
  placementBonus(s: GameState): [number, number, number] | null;
  rounds: number;
  payoffMin: number;
  payoffMax: number;
  /** Seconds a tournament takes to play out on screen. */
  runSeconds: number;
  /** Pause before an automatic rerun. */
  autoDelay: number;
  autoUnlocked(s: GameState): boolean;
  unlocked(s: GameState): boolean;
}

export interface TournamentSlice {
  phase: 'idle' | 'running';
  grid: PayoffGrid | null;
  backed: number;
  /** Final scores of the tournament being shown (running or last finished). */
  scores: number[];
  clock: number;
  auto: boolean;
  /** Consecutive runs in which the backed strategy placed first. */
  streak: number;
  runs: number;
  last: { amount: number; place: number; beaten: number } | null;
  /** Prize waiting to be paid when the run finishes. */
  owed: number;
}

export interface TournamentView {
  unlocked: boolean;
  phase: TournamentSlice['phase'];
  grid: PayoffGrid | null;
  strategies: { id: string; name: string; blurb: string; score: number; place: number }[];
  backed: number;
  entry: string;
  /** Resource ids, so the UI can name them. */
  entryCurrency: string;
  prize: string;
  canRun: boolean;
  progress: number;
  last: TournamentSlice['last'];
  auto: boolean;
  autoUnlocked: boolean;
  streak: number;
}

type Move = 0 | 1;

/** A player's view of the grid: `mine[a][b]` is my payoff when I play `a` and they play `b`. */
interface Seat {
  mine: [[number, number], [number, number]];
  theirs: [[number, number], [number, number]];
}

function seats(grid: PayoffGrid): { row: Seat; col: Seat } {
  const row: Seat = {
    mine: [
      [grid[0][0][0], grid[0][1][0]],
      [grid[1][0][0], grid[1][1][0]],
    ],
    theirs: [
      [grid[0][0][1], grid[0][1][1]],
      [grid[1][0][1], grid[1][1][1]],
    ],
  };
  const col: Seat = {
    mine: [
      [grid[0][0][1], grid[1][0][1]],
      [grid[0][1][1], grid[1][1][1]],
    ],
    theirs: [
      [grid[0][0][0], grid[1][0][0]],
      [grid[0][1][0], grid[1][1][0]],
    ],
  };
  return { row, col };
}

const best = (a: number, b: number): Move => (b > a ? 1 : 0);

/** One strategy's move. `last` is the opponent's previous move (A on the first round). */
export function chooseMove(rule: StrategyRule, seat: Seat, last: Move, rng: Rng): Move {
  switch (rule) {
    case 'coin':
      return rng.chance(0.5) ? 1 : 0;
    case 'alwaysA':
      return 0;
    case 'alwaysB':
      return 1;
    case 'grab':
      return best(Math.max(...seat.mine[0]), Math.max(...seat.mine[1]));
    case 'gift':
      return best(Math.max(...seat.theirs[0]), Math.max(...seat.theirs[1]));
    case 'hedge':
      return best(Math.min(...seat.mine[0]), Math.min(...seat.mine[1]));
    case 'mirror':
      return last;
    case 'counter':
      return best(seat.mine[0][last], seat.mine[1][last]);
  }
}

/** Round robin: every strategy meets every strategy (itself included) in both seats. */
export function playTournament(
  grid: PayoffGrid,
  rules: StrategyRule[],
  rounds: number,
  rng: Rng,
): number[] {
  const scores = rules.map(() => 0);
  const { row, col } = seats(grid);
  for (let i = 0; i < rules.length; i++) {
    for (let j = 0; j < rules.length; j++) {
      let lastRow: Move = 0;
      let lastCol: Move = 0;
      for (let r = 0; r < rounds; r++) {
        const a = chooseMove(rules[i], row, lastCol, rng);
        const b = chooseMove(rules[j], col, lastRow, rng);
        scores[i] += grid[a][b][0];
        if (i !== j) scores[j] += grid[a][b][1];
        lastRow = a;
        lastCol = b;
      }
    }
  }
  return scores;
}

/** 1-based place of `index`: one more than the number of strictly higher scores. */
export function placeOf(scores: number[], index: number): number {
  let place = 1;
  for (const s of scores) if (s > scores[index]) place++;
  return place;
}

export function beatenBy(scores: number[], index: number): number {
  let n = 0;
  for (const s of scores) if (s < scores[index]) n++;
  return n;
}

export function randomGrid(rng: Rng, min: number, max: number): PayoffGrid {
  const cell = (): [number, number] => [rng.int(min, max), rng.int(min, max)];
  return [
    [cell(), cell()],
    [cell(), cell()],
  ];
}

/** A 2 x 2 payoff round robin: back one strategy, pay the entry, win the prize resource. */
export function tournament(config: TournamentConfig): SystemModule {
  const id = config.id ?? 'tournament';
  const slice = (s: GameState) =>
    sys<TournamentSlice>(s, id, () => ({
      phase: 'idle',
      grid: null,
      backed: 0,
      scores: [],
      clock: 0,
      auto: false,
      streak: 0,
      runs: 0,
      last: null,
      owed: 0,
    }));
  const rosterOf = (s: GameState) =>
    Math.max(1, Math.min(config.strategies.length, config.roster(s)));

  function run(s: GameState, rng: Rng): ActionResult {
    const st = slice(s);
    if (st.phase === 'running' || !st.grid) return { ok: false, reason: 'invalid' };
    const entry = D(config.entryCost(s));
    if (res(s, config.entryCurrency).lt(entry)) return { ok: false, reason: 'cannot_afford' };
    addRes(s, config.entryCurrency, entry.neg());
    const n = rosterOf(s);
    if (st.backed >= n) st.backed = 0;
    const rules = config.strategies.slice(0, n).map((d) => d.rule);
    st.scores = playTournament(st.grid, rules, config.rounds, rng);
    const place = placeOf(st.scores, st.backed);
    const beaten = beatenBy(st.scores, st.backed);
    let amount = st.scores[st.backed] * config.prizeMultiplier(s) * Math.max(1, beaten);
    const bonus = config.placementBonus(s);
    if (bonus && place <= 3) amount += bonus[place - 1];
    st.owed = amount;
    st.last = { amount, place, beaten };
    st.phase = 'running';
    st.clock = 0;
    return { ok: true };
  }

  return {
    id,
    init(s) {
      slice(s);
    },
    step(s, dt, ctx) {
      if (!config.unlocked(s)) return;
      const st = slice(s);
      if (!st.grid) st.grid = randomGrid(ctx.rng, config.payoffMin, config.payoffMax);
      st.clock += dt;
      if (st.phase === 'running') {
        if (st.clock < config.runSeconds) return;
        addRes(s, config.prize, st.owed);
        st.owed = 0;
        st.runs += 1;
        const contested = st.scores.length > 1;
        st.streak = contested && st.last?.place === 1 ? st.streak + 1 : 0;
        st.phase = 'idle';
        st.clock = 0;
        st.grid = randomGrid(ctx.rng, config.payoffMin, config.payoffMax);
      } else if (st.auto && config.autoUnlocked(s) && st.clock >= config.autoDelay) {
        if (!run(s, ctx.rng).ok) st.clock = 0;
      }
    },
    handle(s, action, ctx) {
      if (action.type === 'toggle' && action.id === `${id}.auto`) {
        if (!config.autoUnlocked(s)) return { ok: false, reason: 'locked' };
        slice(s).auto = action.on;
        return { ok: true };
      }
      if (action.type !== 'minigame' || action.game !== 'tournament') return undefined;
      if (!config.unlocked(s)) return { ok: false, reason: 'locked' };
      const st = slice(s);
      if (action.op === 'back') {
        const index = Number((action.args as { index?: unknown } | undefined)?.index);
        if (!Number.isInteger(index) || index < 0 || index >= rosterOf(s)) {
          return { ok: false, reason: 'invalid' };
        }
        if (st.phase === 'running') return { ok: false, reason: 'locked' };
        st.backed = index;
        return { ok: true };
      }
      if (action.op === 'run') return run(s, ctx.rng);
      return { ok: false, reason: 'invalid' };
    },
    snapshot(s, out) {
      const st = slice(s);
      const n = rosterOf(s);
      const entry = D(config.entryCost(s));
      const showScores = st.scores.length === n;
      const view: TournamentView = {
        unlocked: config.unlocked(s),
        phase: st.phase,
        grid: st.grid,
        strategies: config.strategies.slice(0, n).map((d, i) => ({
          id: d.id,
          name: d.name,
          blurb: d.blurb,
          score: showScores ? st.scores[i] : 0,
          place: showScores ? placeOf(st.scores, i) : 0,
        })),
        backed: Math.min(st.backed, n - 1),
        entry: entry.toString(),
        entryCurrency: config.entryCurrency,
        prize: config.prize,
        canRun: st.phase === 'idle' && !!st.grid && res(s, config.entryCurrency).gte(entry),
        progress: st.phase === 'running' ? Math.min(1, st.clock / config.runSeconds) : 1,
        last: st.last,
        auto: st.auto,
        autoUnlocked: config.autoUnlocked(s),
        streak: st.streak,
      };
      out.minigames.tournament = view;
      out.values[`${id}.auto`] = st.auto ? 1 : 0;
    },
  };
}
