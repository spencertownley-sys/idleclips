import { describe, expect, it } from 'vitest';
import { repeatDelay } from './hooks';

describe('hold to repeat', () => {
  it('starts at eight a second and speeds up to thirty', () => {
    expect(repeatDelay(0)).toBe(125);
    expect(repeatDelay(10)).toBeLessThan(repeatDelay(1));
    expect(repeatDelay(100)).toBe(33);
  });
});
