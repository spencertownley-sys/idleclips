import { describe, expect, it } from 'vitest';
import {
  BULK_LOOP_CAP,
  fibonacciThreshold,
  geometricCurve,
  loopCurve,
  polynomialCurve,
} from './costs';
import { D } from './decimal';

describe('geometricCurve', () => {
  const curve = geometricCurve({ base: 1, ratio: 1.1, offset: 5 });

  it('prices single units', () => {
    expect(curve.cost(0).toNumber()).toBeCloseTo(6, 9);
    expect(curve.cost(10).toNumber()).toBeCloseTo(5 + 1.1 ** 10, 9);
  });

  it('matches a per-unit loop for bulk totals', () => {
    let total = 0;
    for (let i = 0; i < 25; i++) total += 5 + 1.1 ** (7 + i);
    expect(curve.bulk(7, 25).toNumber()).toBeCloseTo(total, 6);
    expect(curve.bulk(7, 0).toNumber()).toBe(0);
  });

  it('finds the exact max for a budget', () => {
    for (const budget of [0, 5.9, 6, 13, 100, 1234.5, 1e6, 1e12]) {
      const n = curve.max(3, D(budget));
      expect(curve.bulk(3, n).lte(budget)).toBe(true);
      expect(curve.bulk(3, n + 1).gt(budget)).toBe(true);
    }
  });

  it('handles huge budgets without looping', () => {
    const pure = geometricCurve({ base: 500, ratio: 1.07 });
    const n = pure.max(0, D('1e300'));
    expect(n).toBeGreaterThan(9000);
    expect(pure.bulk(0, n).lte('1e300')).toBe(true);
    expect(pure.bulk(0, n + 1).gt('1e300')).toBe(true);
  });
});

describe('polynomialCurve', () => {
  const curve = polynomialCurve({ coef: 1e8, power: 2.78, first: 1e7 });

  it('uses the special first price', () => {
    expect(curve.cost(0).toNumber()).toBe(1e7);
    expect(curve.cost(1).toNumber()).toBeCloseTo(2 ** 2.78 * 1e8, 0);
  });

  it('bulk equals the sum of unit costs', () => {
    const sum = curve.cost(0).add(curve.cost(1)).add(curve.cost(2));
    expect(curve.bulk(0, 3).eq(sum)).toBe(true);
  });

  it('caps the max loop at 10,000 units', () => {
    expect(loopCurve(() => D(1)).max(0, D('1e30'))).toBe(BULK_LOOP_CAP);
  });
});

describe('fibonacciThreshold', () => {
  it('follows 3k, 5k, 8k, 13k, 21k, 34k', () => {
    expect([0, 1, 2, 3, 4, 5].map((i) => fibonacciThreshold(i).toNumber())).toEqual([
      3000, 5000, 8000, 13000, 21000, 34000,
    ]);
  });
});
