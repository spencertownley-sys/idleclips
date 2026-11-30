import { addRes, addStat, res, setFlag, sys } from '../state';
import type { ActionResult, GameState, Rng, SystemModule } from '../types';

export interface MarketConfig {
  id?: string;
  /** Resource deposited and withdrawn. */
  currency: string;
  /** Resource that pays for desk levels. */
  upgradeCurrency: string;
  /** Risk levels; a higher divisor means smaller positions and smaller moves. */
  risks: { id: string; label: string; divisor: number }[];
  defaultRisk: number;
  maxPositions: number;
  /** Chance per second to open a position while below the cap. */
  openChance: number;
  /** Seconds between price moves. */
  moveInterval: number;
  /** Chance that a given position moves on a move tick. */
  moveChance: number;
  /** Base probability that a move is upward, before desk levels. */
  edge(s: GameState): number;
  edgePerLevel: number;
  /** A position can be closed once it has moved this many times. */
  sellAfterMoves: number;
  sellChance: number;
  /** New positions open at a price between these bounds. */
  priceMin: number;
  priceMax: number;
  upgradeCost(level: number): number;
  unlocked(s: GameState): boolean;
  /** Ticker symbols for positions (cosmetic). */
  symbols: string[];
  /** Stat that accumulates everything withdrawn. */
  withdrawnStat: string;
  /** Flag set when the desk is worth half or less of what was put in. */
  bustFlag: string;
}

export interface Position {
  sym: string;
  shares: number;
  price: number;
  moves: number;
  divisor: number;
  /** Recent prices, newest last, for the sparkline. */
  history: number[];
}

export interface MarketSlice {
  balance: number;
  positions: Position[];
  risk: number;
  level: number;
  /** Net amount put in and not yet taken out. */
  basis: number;
  secClock: number;
  moveClock: number;
  opened: number;
}

export interface MarketView {
  unlocked: boolean;
  balance: number;
  invested: number;
  total: number;
  risk: number;
  risks: string[];
  level: number;
  edge: number;
  upgradeCost: number;
  upgradeCurrency: string;
  canUpgrade: boolean;
  positions: { sym: string; value: number; price: number; history: number[] }[];
}

const HISTORY = 12;

export function invested(st: MarketSlice): number {
  let total = 0;
  for (const p of st.positions) total += p.shares * p.price;
  return total;
}

export function deskTotal(st: MarketSlice): number {
  return st.balance + invested(st);
}

/** `ceil(random * price / (4 * riskDiv))`, in cents so small positions still move. */
export function moveDelta(random: number, price: number, divisor: number): number {
  return Math.ceil(((random * price) / (4 * divisor)) * 100) / 100;
}

function movePosition(p: Position, rng: Rng, edge: number): void {
  const up = rng.next() <= edge;
  const delta = moveDelta(rng.next(), p.price, p.divisor);
  p.price = Math.max(0, Math.round((p.price + (up ? delta : -delta)) * 100) / 100);
  p.moves += 1;
  p.history.push(p.price);
  if (p.history.length > HISTORY) p.history.shift();
}

/** An automated stock desk: deposit, pick a risk level, withdraw later. */
export function market(config: MarketConfig): SystemModule & { total(s: GameState): number } {
  const id = config.id ?? 'market';
  const slice = (s: GameState) =>
    sys<MarketSlice>(s, id, () => ({
      balance: 0,
      positions: [],
      risk: config.defaultRisk,
      level: 0,
      basis: 0,
      secClock: 0,
      moveClock: 0,
      opened: 0,
    }));
  const edgeOf = (s: GameState, st: MarketSlice) => config.edge(s) + st.level * config.edgePerLevel;

  function handleOp(s: GameState, op: string, args: unknown): ActionResult {
    const st = slice(s);
    switch (op) {
      case 'deposit': {
        const fraction = Number((args as { fraction?: unknown } | undefined)?.fraction ?? 1);
        if (!(fraction > 0 && fraction <= 1)) return { ok: false, reason: 'invalid' };
        const amount = Math.floor(res(s, config.currency).toNumber() * fraction * 100) / 100;
        if (!(amount > 0)) return { ok: false, reason: 'cannot_afford' };
        addRes(s, config.currency, -amount);
        st.balance += amount;
        st.basis += amount;
        return { ok: true };
      }
      case 'withdraw': {
        if (!(st.balance > 0)) return { ok: false, reason: 'cannot_afford' };
        const amount = st.balance;
        addRes(s, config.currency, amount);
        addStat(s, config.withdrawnStat, amount);
        st.balance = 0;
        st.basis = Math.max(0, st.basis - amount);
        return { ok: true };
      }
      case 'risk': {
        const risk = Number((args as { risk?: unknown } | undefined)?.risk);
        if (!Number.isInteger(risk) || risk < 0 || risk >= config.risks.length) {
          return { ok: false, reason: 'invalid' };
        }
        st.risk = risk;
        return { ok: true };
      }
      case 'upgrade': {
        const price = config.upgradeCost(st.level);
        if (res(s, config.upgradeCurrency).lt(price)) return { ok: false, reason: 'cannot_afford' };
        addRes(s, config.upgradeCurrency, -price);
        st.level += 1;
        return { ok: true };
      }
      default:
        return { ok: false, reason: 'invalid' };
    }
  }

  return {
    id,
    total: (s) => deskTotal(slice(s)),
    init(s) {
      slice(s);
    },
    step(s, dt, ctx) {
      if (!config.unlocked(s)) return;
      const st = slice(s);
      st.secClock += dt;
      st.moveClock += dt;

      if (st.secClock >= 1) {
        st.secClock -= 1;
        if (st.positions.length < config.maxPositions && ctx.rng.chance(config.openChance)) {
          const divisor = config.risks[st.risk].divisor;
          const budget = Math.min(st.balance, Math.ceil(deskTotal(st) / divisor));
          if (budget >= 1) {
            const price = ctx.rng.int(config.priceMin, config.priceMax);
            st.positions.push({
              sym: config.symbols[st.opened % config.symbols.length],
              shares: budget / price,
              price,
              moves: 0,
              divisor,
              history: [price],
            });
            st.opened += 1;
            st.balance -= budget;
          }
        }
      }

      if (st.moveClock >= config.moveInterval) {
        st.moveClock -= config.moveInterval;
        const edge = edgeOf(s, st);
        for (const p of st.positions) {
          if (ctx.rng.chance(config.moveChance)) movePosition(p, ctx.rng, edge);
        }
        const oldest = st.positions[0];
        if (oldest && oldest.moves >= config.sellAfterMoves && ctx.rng.chance(config.sellChance)) {
          st.balance += oldest.shares * oldest.price;
          st.positions.shift();
        }
        if (st.basis >= 100 && deskTotal(st) <= st.basis * 0.5) setFlag(s, config.bustFlag);
      }
    },
    handle(s, action) {
      if (action.type !== 'minigame' || action.game !== 'market') return undefined;
      if (!config.unlocked(s)) return { ok: false, reason: 'locked' };
      return handleOp(s, action.op, action.args);
    },
    snapshot(s, out) {
      const st = slice(s);
      const upgradeCost = config.upgradeCost(st.level);
      const view: MarketView = {
        unlocked: config.unlocked(s),
        balance: st.balance,
        invested: invested(st),
        total: deskTotal(st),
        risk: st.risk,
        risks: config.risks.map((r) => r.label),
        level: st.level,
        edge: edgeOf(s, st),
        upgradeCost,
        upgradeCurrency: config.upgradeCurrency,
        canUpgrade: res(s, config.upgradeCurrency).gte(upgradeCost),
        positions: st.positions.map((p) => ({
          sym: p.sym,
          value: p.shares * p.price,
          price: p.price,
          history: p.history.slice(),
        })),
      };
      out.minigames.market = view;
    },
  };
}
