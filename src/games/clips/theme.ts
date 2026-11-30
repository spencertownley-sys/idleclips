import type { ThemeTokens } from '../../engine/theme';

/**
 * IdleClips: 1960s screen-print on white paper. Navy ink, signal red for actions, mustard for
 * progress. Contrast: text and dim text on white are 13:1 and 6:1; white on red is 5.4:1; the
 * darker mustard focus ring is 3.6:1 against white.
 */
export const clipsTheme: ThemeTokens = {
  bg: '#FFFFFF',
  panel: '#FFFFFF',
  panelRaised: '#F6F1E6',
  line: '#1D2B4A',
  text: '#1D2B4A',
  textDim: '#56607A',
  accent: '#C23A26',
  accent2: '#B07612',
  good: '#2E7D4F',
  danger: '#B3261E',
  enemy: '#6B4C9A',
  radius: 6,
  easing: 'cubic-bezier(0.2, 0, 0, 1)',
  duration: 160,
  glowSize: 0,
  glowAlpha: 0,
  sweep: 'scan',
  shadow: '0 3px 0 #1D2B4A',
  fontHeading: 'Inter, system-ui, sans-serif',
  light: true,
};
