import { D, Decimal, ZERO, type DecimalSource } from '../decimal';
import { addRes, addStat, res, sys } from '../state';
import type { GameState, SystemModule } from '../types';

export interface GeneratorIo {
  /** Consumed per unit made (wire, water). */
  input?: { resource: string; per: number };
  /** Every listed resource receives the amount made. */
  outputs: string[];
  /** Lifetime counters that also receive the amount made. */
  stats?: string[];
}

export interface ClickConfig extends GeneratorIo {
  target: string;
  amount(s: GameState): number;
  enabled?(s: GameState): boolean;
}

export interface ProducerConfig extends GeneratorIo {
  id: string;
  /** How many units are running. */
  count(s: GameState): number;
  /** Output per unit per second, with every multiplier applied. */
  rate(s: GameState): DecimalSource;
  enabled?(s: GameState): boolean;
}

export interface GeneratorsConfig {
  id?: string;
  click?: ClickConfig;
  producers: ProducerConfig[];
  /** Multiplies every producer (seasons, global boosts). Defaults to 1. */
  multiplier?(s: GameState): DecimalSource;
}

interface Slice {
  /** Units made per producer since the last `produced` event. */
  made: Record<string, number>;
  clock: number;
}

function limitByInput(s: GameState, io: GeneratorIo, wanted: Decimal): Decimal {
  if (!io.input) return wanted;
  const available = res(s, io.input.resource).div(io.input.per);
  if (available.lte(0)) return ZERO;
  return Decimal.min(wanted, available);
}

function deliver(s: GameState, io: GeneratorIo, amount: Decimal): void {
  if (io.input) {
    const left = res(s, io.input.resource).sub(amount.mul(io.input.per));
    s.resources[io.input.resource] = left.lt(1e-9) ? ZERO : left;
  }
  for (const out of io.outputs) addRes(s, out, amount);
  if (io.stats) for (const st of io.stats) addStat(s, st, amount);
}

/** Per-second rate of one producer right now, ignoring input limits. */
export function producerRate(s: GameState, p: ProducerConfig, mult: DecimalSource = 1): Decimal {
  if (p.enabled && !p.enabled(s)) return ZERO;
  const n = p.count(s);
  if (n <= 0) return ZERO;
  return D(p.rate(s)).mul(n).mul(mult);
}

/** Click target plus per-second producers. */
export function generators(config: GeneratorsConfig): SystemModule {
  const id = config.id ?? 'generators';
  const slice = (s: GameState) => sys<Slice>(s, id, () => ({ made: {}, clock: 0 }));
  return {
    id,
    init(s) {
      slice(s);
    },
    step(s, dt, ctx) {
      const st = slice(s);
      const mult = config.multiplier ? config.multiplier(s) : 1;
      for (const p of config.producers) {
        const wanted = producerRate(s, p, mult).mul(dt);
        if (wanted.lte(0)) continue;
        const amount = limitByInput(s, p, wanted);
        if (amount.lte(0)) continue;
        deliver(s, p, amount);
        st.made[p.id] = (st.made[p.id] ?? 0) + Math.min(amount.toNumber(), 1e300);
      }
      st.clock += dt;
      if (st.clock >= 1) {
        st.clock -= 1;
        for (const p of config.producers) {
          const made = st.made[p.id];
          if (made)
            ctx.bus.emit('produced', { resource: p.outputs[0], amount: made, source: p.id });
        }
        st.made = {};
      }
    },
    handle(s, action, ctx) {
      const click = config.click;
      if (action.type !== 'click' || !click || action.target !== click.target) return undefined;
      if (click.enabled && !click.enabled(s)) return { ok: false, reason: 'locked' };
      const wanted = D(click.amount(s));
      const amount = limitByInput(s, click, wanted).floor();
      if (amount.lt(1)) return { ok: false, reason: 'cannot_afford' };
      deliver(s, click, amount);
      addStat(s, 'clicks', 1);
      ctx.bus.emit('produced', {
        resource: click.outputs[0],
        amount: amount.toNumber(),
        source: 'click',
      });
      return { ok: true };
    },
    snapshot(s, out) {
      const mult = config.multiplier ? config.multiplier(s) : 1;
      for (const p of config.producers) {
        let rate = producerRate(s, p, mult);
        if (p.input && res(s, p.input.resource).lte(0)) rate = ZERO;
        out.values[`rate.${p.id}`] = Math.min(rate.toNumber(), 1e300);
        if (rate.lte(0)) continue;
        for (const o of p.outputs) {
          const entry = out.resources[o];
          if (entry) entry.rate = D(entry.rate).add(rate).toString();
        }
        if (p.input) {
          const entry = out.resources[p.input.resource];
          if (entry) entry.rate = D(entry.rate).sub(rate.mul(p.input.per)).toString();
        }
      }
    },
  };
}
