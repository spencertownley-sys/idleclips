import { describe, expect, it } from 'vitest';
import { clipsTheme } from './clips/theme';
import { verdantTheme } from './verdant/theme';
import { themeVars } from '../ui/theme';

describe('themeVars', () => {
  it('maps both token sets onto the shared CSS variables', () => {
    const clips = themeVars(clipsTheme) as Record<string, string>;
    const verdant = themeVars(verdantTheme) as Record<string, string>;
    expect(clips['--accent']).toBe('#C23A26');
    expect(clips['--bg']).toBe('#FFFFFF');
    expect(verdant['--accent']).toBe('#2E7A3D');
    expect(verdant['--bg']).toBe('#FFFFFF');
    expect(clips['--radius']).toBe('6px');
    expect(verdant['--radius']).toBe('10px');
    expect(Object.keys(clips).sort()).toEqual(Object.keys(verdant).sort());
  });
});
