import { Decimal } from '../decimal';
import { addRes, addStat, pushLog, res, sys } from '../state';
import type { GameState, Rng, SystemModule } from '../types';

export interface BattlesConfig {
  id?: string;
  /** Resource ids of the two populations. */
  own: string;
  enemy: string;
  /** Battles can start once the enemy outnumbers this. */
  minEnemy: number;
  /** Chance per second while no battle is running. */
  chance: number;
  rounds: number;
  roundSeconds: number;
  /** Losses per round are `lossCoef * other side * strength * r`, r in [rMin, rMax]. */
  lossCoef: number;
  enemyStrength: number;
  rMin: number;
  rMax: number;
  /** The player's strength multiplier (0 means the enemy takes no losses). */
  strength(s: GameState): number;
  /** Resource won and lost. */
  renown: string;
  shipsPer: number;
  maxShips: number;
  /** Bonus per consecutive win, when the perk is owned. */
  streakBonus(s: GameState): number;
  /** Stat that accumulates own losses. */
  lostStat: string;
  /** Builds a battle name, or null while battles are unnamed. */
  name?(s: GameState, index: number, rng: Rng): string | null;
  unlocked(s: GameState): boolean;
  lines?: {
    won?(name: string | null, renown: number): string;
    lost?(name: string | null, renown: number): string;
  };
}

export interface BattleState {
  name: string | null;
  /** Forces committed and remaining, as Decimal strings. */
  own0: string;
  enemy0: string;
  own: string;
  enemy: string;
  round: number;
  clock: number;
}

export interface BattlesSlice {
  active: BattleState | null;
  clock: number;
  streak: number;
  bestStreak: number;
  wins: number;
  losses: number;
  fought: number;
  last: { won: boolean; renown: number; name: string | null } | null;
}

export interface BattlesView {
  unlocked: boolean;
  active: null | {
    name: string | null;
    round: number;
    rounds: number;
    own: number;
    enemy: number;
    ownShips: number;
    enemyShips: number;
  };
  streak: number;
  wins: number;
  losses: number;
  last: BattlesSlice['last'];
}

export function shipsShown(side: Decimal, per: number, max: number): number {
  return Math.min(max, Math.ceil(Math.min(side.div(per).toNumber(), max + 1)));
}

/** Round-by-round fights between two populations, paying out renown. */
export function battles(config: BattlesConfig): SystemModule {
  const id = config.id ?? 'battles';
  const slice = (s: GameState) =>
    sys<BattlesSlice>(s, id, () => ({
      active: null,
      clock: 0,
      streak: 0,
      bestStreak: 0,
      wins: 0,
      losses: 0,
      fought: 0,
      last: null,
    }));

  return {
    id,
    init(s) {
      slice(s);
    },
    step(s, dt, ctx) {
      if (!config.unlocked(s)) return;
      const st = slice(s);
      const b = st.active;
      if (!b) {
        st.clock += dt;
        if (st.clock < 1) return;
        st.clock -= 1;
        const own = res(s, config.own);
        const enemy = res(s, config.enemy);
        if (enemy.lte(config.minEnemy) || own.lte(0) || !ctx.rng.chance(config.chance)) return;
        const p = own.mul(ctx.rng.next());
        const e = enemy.mul(ctx.rng.next());
        st.fought += 1;
        st.active = {
          name: config.name ? config.name(s, st.fought, ctx.rng) : null,
          own0: p.toString(),
          enemy0: e.toString(),
          own: p.toString(),
          enemy: e.toString(),
          round: 0,
          clock: 0,
        };
        ctx.bus.emit('battle', { phase: 'start', data: { name: st.active.name } });
        return;
      }

      b.clock += dt;
      if (b.clock < config.roundSeconds) return;
      b.clock -= config.roundSeconds;
      let own = new Decimal(b.own);
      let enemy = new Decimal(b.enemy);
      const r1 = ctx.rng.range(config.rMin, config.rMax);
      const r2 = ctx.rng.range(config.rMin, config.rMax);
      const ownLoss = Decimal.min(own, enemy.mul(config.lossCoef * config.enemyStrength * r1));
      const enemyLoss = Decimal.min(enemy, own.mul(config.lossCoef * config.strength(s) * r2));
      own = own.sub(ownLoss);
      enemy = enemy.sub(enemyLoss);
      s.resources[config.own] = Decimal.max(0, res(s, config.own).sub(ownLoss));
      s.resources[config.enemy] = Decimal.max(0, res(s, config.enemy).sub(enemyLoss));
      addStat(s, config.lostStat, ownLoss);
      b.own = own.toString();
      b.enemy = enemy.toString();
      b.round += 1;
      ctx.bus.emit('battle', { phase: 'round', data: { round: b.round } });

      const over = b.round >= config.rounds || own.lte(0) || enemy.lte(0);
      if (!over) return;
      const own0 = new Decimal(b.own0);
      const enemy0 = new Decimal(b.enemy0);
      const ownShare = own0.gt(0) ? own.div(own0).toNumber() : 0;
      const enemyShare = enemy0.gt(0) ? enemy.div(enemy0).toNumber() : 0;
      const won = enemy.lte(0) ? own.gt(0) : own.lte(0) ? false : ownShare > enemyShare;
      let renown: number;
      if (won) {
        st.streak += 1;
        st.bestStreak = Math.max(st.bestStreak, st.streak);
        st.wins += 1;
        renown =
          shipsShown(enemy0, config.shipsPer, config.maxShips) +
          config.streakBonus(s) * (st.streak - 1);
        addRes(s, config.renown, renown);
      } else {
        st.streak = 0;
        st.losses += 1;
        renown = -shipsShown(own0, config.shipsPer, config.maxShips);
        s.resources[config.renown] = Decimal.max(0, res(s, config.renown).add(renown));
      }
      st.last = { won, renown, name: b.name };
      st.active = null;
      st.clock = 0;
      const line = won ? config.lines?.won : config.lines?.lost;
      if (line) pushLog(s, ctx.bus, line(b.name, Math.abs(renown)), won ? 'good' : 'warn');
      ctx.bus.emit('battle', { phase: 'end', data: { won } });
    },
    snapshot(s, out) {
      const st = slice(s);
      const b = st.active;
      const view: BattlesView = {
        unlocked: config.unlocked(s),
        active: b
          ? {
              name: b.name,
              round: b.round,
              rounds: config.rounds,
              own: new Decimal(b.own).div(b.own0).toNumber() || 0,
              enemy: new Decimal(b.enemy).div(b.enemy0).toNumber() || 0,
              ownShips: shipsShown(new Decimal(b.own), config.shipsPer, config.maxShips),
              enemyShips: shipsShown(new Decimal(b.enemy), config.shipsPer, config.maxShips),
            }
          : null,
        streak: st.streak,
        wins: st.wins,
        losses: st.losses,
        last: st.last,
      };
      out.minigames[id] = view;
    },
  };
}
