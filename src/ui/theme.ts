import type { CSSProperties } from 'react';
import type { ThemeTokens } from '../engine/theme';

/** CSS variables for a token set. Spread onto a wrapper's `style` to theme everything inside it. */
export function themeVars(t: ThemeTokens): CSSProperties {
  const vars: Record<string, string> = {
    '--bg': t.bg,
    '--panel': t.panel,
    '--panel-raised': t.panelRaised,
    '--line': t.line,
    '--text': t.text,
    '--text-dim': t.textDim,
    '--accent': t.accent,
    '--accent-2': t.accent2,
    '--good': t.good,
    '--danger': t.danger,
    '--enemy': t.enemy,
    '--radius': `${t.radius}px`,
    '--ease': t.easing,
    '--dur': `${t.duration}ms`,
    '--glow':
      t.shadow ??
      `0 0 ${t.glowSize}px color-mix(in srgb, ${t.accent} ${Math.round(t.glowAlpha * 100)}%, transparent)`,
    '--font-heading': t.fontHeading ?? '"Chakra Petch", system-ui, sans-serif',
    '--big-bg': t.light ? t.accent : t.panelRaised,
    '--big-fg': t.light ? '#FFFFFF' : t.accent,
    '--scrim': t.light
      ? 'rgba(29, 43, 74, 0.55)'
      : 'color-mix(in srgb, var(--bg) 90%, transparent)',
  };
  return vars as CSSProperties;
}

/** Applies a token set to the document root (used by the full-screen game view). */
export function applyTheme(t: ThemeTokens, root: HTMLElement = document.documentElement): void {
  const vars = themeVars(t) as Record<string, string>;
  for (const key of Object.keys(vars)) root.style.setProperty(key, vars[key]);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', t.bg);
}
