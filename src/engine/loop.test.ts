import { describe, expect, it } from 'vitest';
import { createAccumulator, createDriver, MAX_CATCHUP, STEP, type LoopEnv } from './loop';

describe('fixed-step accumulator', () => {
  it('runs whole 50 ms steps and carries the remainder', () => {
    let steps = 0;
    const acc = createAccumulator(() => steps++);
    expect(acc.advance(0.049)).toBe(0);
    expect(acc.advance(0.002)).toBe(1);
    expect(acc.pending()).toBeCloseTo(0.001, 6);
    expect(acc.advance(0.2)).toBe(4);
    expect(steps).toBe(5);
  });

  it('gives exactly 20 steps per second regardless of frame size', () => {
    for (const frame of [1 / 60, 1 / 144, 0.05, 0.25, 1]) {
      let steps = 0;
      const acc = createAccumulator(() => steps++);
      let t = 0;
      while (t < 10 - 1e-9) {
        acc.advance(frame);
        t += frame;
      }
      expect(Math.abs(steps - 200)).toBeLessThanOrEqual(1);
    }
  });

  it('always passes the fixed dt to the step function', () => {
    const seen = new Set<number>();
    const acc = createAccumulator((dt) => seen.add(dt));
    acc.advance(0.33);
    expect([...seen]).toEqual([STEP]);
  });

  it('caps catch-up at 60 s and discards the rest', () => {
    let steps = 0;
    const acc = createAccumulator(() => steps++);
    acc.advance(3600);
    expect(steps).toBe(MAX_CATCHUP / STEP);
    expect(acc.pending()).toBeLessThan(STEP);
  });

  it('ignores zero, negative and NaN elapsed time', () => {
    let steps = 0;
    const acc = createAccumulator(() => steps++);
    acc.advance(0);
    acc.advance(-5);
    acc.advance(Number.NaN);
    expect(steps).toBe(0);
  });
});

function fakeEnv() {
  let time = 0;
  let hidden = false;
  let frame: (() => void) | undefined;
  let interval: (() => void) | undefined;
  let visibility: (() => void) | undefined;
  const env: LoopEnv = {
    now: () => time,
    requestFrame: (cb) => {
      frame = cb;
      return 1;
    },
    cancelFrame: () => {
      frame = undefined;
    },
    setInterval: (cb) => {
      interval = cb;
      return 2;
    },
    clearInterval: () => {
      interval = undefined;
    },
    isHidden: () => hidden,
    onVisibilityChange: (cb) => {
      visibility = cb;
      return () => {
        visibility = undefined;
      };
    },
  };
  return {
    env,
    advance(ms: number) {
      time += ms;
    },
    runFrame() {
      const cb = frame;
      frame = undefined;
      cb?.();
    },
    runInterval: () => interval?.(),
    hasFrame: () => frame !== undefined,
    hasInterval: () => interval !== undefined,
    setHidden(value: boolean) {
      hidden = value;
      visibility?.();
    },
  };
}

describe('real-time driver', () => {
  it('uses animation frames while visible and a 1 s timer while hidden', () => {
    const fake = fakeEnv();
    const elapsed: number[] = [];
    const driver = createDriver((s) => elapsed.push(s), fake.env);
    driver.start();
    expect(fake.hasFrame()).toBe(true);
    fake.advance(16);
    fake.runFrame();
    expect(elapsed).toEqual([0.016]);

    fake.advance(4);
    fake.setHidden(true);
    expect(fake.hasFrame()).toBe(false);
    expect(fake.hasInterval()).toBe(true);
    fake.advance(1000);
    fake.runInterval();
    expect(elapsed[elapsed.length - 1]).toBe(1);

    fake.setHidden(false);
    expect(fake.hasInterval()).toBe(false);
    expect(fake.hasFrame()).toBe(true);
    driver.stop();
    expect(fake.hasFrame()).toBe(false);
  });
});
