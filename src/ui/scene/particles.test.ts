import { describe, expect, it } from 'vitest';
import { ParticlePool } from './particles';

describe('ParticlePool', () => {
  it('never exceeds its cap and reuses dead slots', () => {
    const pool = new ParticlePool(3);
    expect([1, 2, 3, 4].map(() => pool.spawn({ x: 0, y: 0, life: 1 }))).toEqual([
      true,
      true,
      true,
      false,
    ]);
    pool.update(1.5);
    expect(pool.count).toBe(0);
    expect(pool.spawn({ x: 0, y: 0, life: 1 })).toBe(true);
    expect(pool.count).toBe(1);
  });

  it('integrates velocity and gravity', () => {
    const pool = new ParticlePool(1);
    pool.spawn({ x: 0, y: 0, vx: 10, vy: 0, g: 100, life: 5 });
    pool.update(0.5);
    pool.each((p) => {
      expect(p.x).toBe(5);
      expect(p.vy).toBe(50);
      expect(p.y).toBe(25);
    });
  });

  it('spawns nothing when the setting is off', () => {
    const pool = new ParticlePool(0);
    expect(pool.spawn({ x: 0, y: 0 })).toBe(false);
  });
});
