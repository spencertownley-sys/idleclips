import type { ThemeTokens } from '../../engine/theme';

/**
 * Verdant Protocol: 1960s screen-print on white paper in forest-green ink, leaf green for
 * actions, gold for progress. Text and dim text on white are 11:1 and 5.7:1; white on leaf green
 * is 5.3:1; the dark gold focus ring is 3.5:1.
 */
export const verdantTheme: ThemeTokens = {
  bg: '#FFFFFF',
  panel: '#FFFFFF',
  panelRaised: '#F3EFE2',
  line: '#1F3B2D',
  text: '#1F3B2D',
  textDim: '#526A5C',
  accent: '#2E7A3D',
  accent2: '#A8740F',
  good: '#2F6FA0',
  danger: '#A4452C',
  enemy: '#6F737B',
  radius: 10,
  easing: 'cubic-bezier(0.34, 1.3, 0.64, 1)',
  duration: 220,
  glowSize: 0,
  glowAlpha: 0,
  sweep: 'leaf',
  shadow: '0 3px 0 #1F3B2D',
  fontHeading: 'Inter, system-ui, sans-serif',
  light: true,
};
