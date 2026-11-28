/** Design tokens a pack supplies. Values map to the CSS variables in UI_UX_NOTES §2.1. */
export interface ThemeTokens {
  bg: string;
  panel: string;
  panelRaised: string;
  line: string;
  text: string;
  textDim: string;
  accent: string;
  accent2: string;
  good: string;
  danger: string;
  enemy: string;
  radius: number;
  easing: string;
  duration: number;
  glowSize: number;
  glowAlpha: number;
  /** Panel reveal sweep style. */
  sweep: 'scan' | 'leaf';
}
