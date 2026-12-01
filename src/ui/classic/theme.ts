import type { ThemeTokens } from '../../engine/theme';

/**
 * The classic view's look: black text on white, one monospace face, square edges, no glow or
 * motion. Used by the text UI and by the shared sheets (settings, achievements) it opens.
 */
export const classicTheme: ThemeTokens = {
  bg: '#FFFFFF',
  panel: '#FFFFFF',
  panelRaised: '#F2F2F2',
  line: '#000000',
  text: '#000000',
  textDim: '#555555',
  accent: '#000000',
  accent2: '#555555',
  good: '#1F6B2F',
  danger: '#A11A1A',
  enemy: '#555555',
  radius: 0,
  easing: 'linear',
  duration: 0,
  glowSize: 0,
  glowAlpha: 0,
  sweep: 'scan',
  shadow: 'none',
  fontHeading: "'JetBrains Mono', ui-monospace, monospace",
  light: true,
};
