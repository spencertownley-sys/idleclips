import { D, Decimal, ZERO, type DecimalSource } from './decimal';

/** Hard cap on per-unit loops, so "max" can never stall a frame. */
export const BULK_LOOP_CAP = 10_000;

export interface CostCurve {
  /** Price of the next unit when `owned` are held. */
  cost(owned: number): Decimal;
  /** Total price of the next `n` units. */
  bulk(owned: number, n: number): Decimal;
  /** How many units `budget` buys. */
  max(owned: number, budget: Decimal): number;
}

/** `offset + base * ratio ^ owned`, with closed forms for totals and "max". */
export function geometricCurve(opts: {
  base: DecimalSource;
  ratio: number;
  offset?: DecimalSource;
}): CostCurve {
  const base = D(opts.base);
  const offset = D(opts.offset ?? 0);
  const r = opts.ratio;
  const cost = (owned: number) => offset.add(base.mul(Decimal.pow(r, owned)));
  const bulk = (owned: number, n: number): Decimal => {
    if (n <= 0) return ZERO;
    const first = base.mul(Decimal.pow(r, owned));
    const series =
      r === 1
        ? first.mul(n)
        : first.mul(
            Decimal.pow(r, n)
              .sub(1)
              .div(r - 1),
          );
    return series.add(offset.mul(n));
  };
  const max = (owned: number, budget: Decimal): number => {
    if (budget.lt(cost(owned))) return 0;
    const first = base.mul(Decimal.pow(r, owned));
    // Upper bound from the pure geometric part, then tighten for the offset by bisection.
    let hi: number;
    if (r === 1) {
      hi = budget.div(first.add(offset)).floor().toNumber();
    } else {
      hi = Math.floor(
        budget
          .mul(r - 1)
          .div(first)
          .add(1)
          .log(r),
      );
    }
    hi = Math.max(1, Math.min(hi, 1e9));
    if (bulk(owned, hi).lte(budget)) return hi;
    let lo = 1;
    while (hi - lo > 1) {
      const mid = Math.floor((lo + hi) / 2);
      if (bulk(owned, mid).lte(budget)) lo = mid;
      else hi = mid;
    }
    return lo;
  };
  return { cost, bulk, max };
}

/** Any other curve: totals and "max" by a loop capped at `BULK_LOOP_CAP` units. */
export function loopCurve(cost: (owned: number) => Decimal): CostCurve {
  return {
    cost,
    bulk(owned, n) {
      let total = ZERO;
      const count = Math.min(n, BULK_LOOP_CAP);
      for (let i = 0; i < count; i++) total = total.add(cost(owned + i));
      return total;
    },
    max(owned, budget) {
      let total = ZERO;
      let n = 0;
      while (n < BULK_LOOP_CAP) {
        total = total.add(cost(owned + n));
        if (total.gt(budget)) break;
        n++;
      }
      return n;
    },
  };
}

/** `(owned + 1) ^ power * coef`, optionally with a different price for the first unit. */
export function polynomialCurve(opts: {
  coef: DecimalSource;
  power: number;
  first?: DecimalSource;
}): CostCurve {
  const coef = D(opts.coef);
  const first = opts.first === undefined ? undefined : D(opts.first);
  const p = opts.power;
  const looped = loopCurve((owned) =>
    owned === 0 && first ? first : coef.mul(Decimal.pow(owned + 1, p)),
  );
  return {
    ...looped,
    bulk(owned, n) {
      if (n <= BULK_LOOP_CAP) return looped.bulk(owned, n);
      // Beyond the loop cap (recycling a huge fleet): exact head, integral for the tail.
      const head = looped.bulk(owned, BULK_LOOP_CAP);
      const a = owned + BULK_LOOP_CAP + 0.5;
      const b = owned + n + 0.5;
      const tail = Decimal.pow(b, p + 1)
        .sub(Decimal.pow(a, p + 1))
        .div(p + 1);
      return head.add(coef.mul(tail));
    },
  };
}

/** The `n`-th threshold of a Fibonacci-style ladder starting `a, b` (0-based), times `scale`. */
export function fibonacciThreshold(index: number, a = 3, b = 5, scale = 1000): Decimal {
  let x = D(a);
  let y = D(b);
  for (let i = 0; i < index; i++) {
    const next = x.add(y);
    x = y;
    y = next;
  }
  return x.mul(scale);
}
