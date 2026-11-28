import { describe, expect, it } from 'vitest';
import { D, formatDuration, formatNumber } from './decimal';

describe('formatNumber', () => {
  it('groups small numbers and keeps a little precision', () => {
    expect(formatNumber(0)).toBe('0');
    expect(formatNumber(3.2)).toBe('3.20');
    expect(formatNumber(42.5)).toBe('42.5');
    expect(formatNumber(18400)).toBe('18,400');
    expect(formatNumber(999999)).toBe('999,999');
  });

  it('uses short suffixes from a million up', () => {
    expect(formatNumber(1_230_000)).toBe('1.23 M');
    expect(formatNumber(D('4.56e15'))).toBe('4.56 Qa');
    expect(formatNumber(D('7.5e18'))).toBe('7.50 Qi');
    expect(formatNumber(D('1e33'))).toBe('1.00 Dc');
    expect(formatNumber(D('999999e3'))).toBe('1.00 B');
  });

  it('falls back to scientific beyond the named range', () => {
    expect(formatNumber(D('3e55'))).toBe('3.00e55');
    expect(formatNumber(D('6e27'), 'scientific')).toBe('6.00e27');
    expect(formatNumber(1_230_000, 'scientific')).toBe('1.23e6');
  });

  it('spells out magnitudes in words mode', () => {
    expect(formatNumber(1_230_000, 'words')).toBe('1.23 million');
    expect(formatNumber(D('4.56e15'), 'words')).toBe('4.56 quadrillion');
    expect(formatNumber(D('1e40'), 'words')).toBe('1.00e40');
  });

  it('formats kinds', () => {
    expect(formatNumber(4210.7, 'short', 'int')).toBe('4,210');
    expect(formatNumber(0.25, 'short', 'money')).toBe('$0.25');
    expect(formatNumber(1930, 'short', 'money')).toBe('$1,930.00');
    expect(formatNumber(2_500_000, 'short', 'money')).toBe('$2.50 M');
    expect(formatNumber(-12.5, 'short', 'money')).toBe('-$12.50');
    expect(formatNumber(0.67, 'short', 'percent')).toBe('67%');
    expect(formatNumber(0.032, 'short', 'percent')).toBe('3.2%');
    expect(formatNumber(1.84, 'short', 'mult')).toBe('x1.84');
  });

  it('handles negatives', () => {
    expect(formatNumber(-10000)).toBe('-10,000');
    expect(formatNumber(-38.25)).toBe('-38.3');
  });
});

describe('formatDuration', () => {
  it('prints m:ss and h:mm:ss', () => {
    expect(formatDuration(45)).toBe('0:45');
    expect(formatDuration(75)).toBe('1:15');
    expect(formatDuration(3 * 3600 + 15 * 60 + 9)).toBe('3:15:09');
  });
});
