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
  /** Replaces the computed glow with a fixed shadow (a flat printed offset, for example). */
  shadow?: string;
  /** Heading font stack. Defaults to Chakra Petch. */
  fontHeading?: string;
  /** Light themes need dark scrims behind overlays instead of `bg`. */
  light?: boolean;
}
