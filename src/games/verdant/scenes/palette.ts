/** The screen-print inks shared by every Verdant scene. */
export const INK = {
  forest: '#1F3B2D',
  deep: '#143024',
  green: '#2E7A3D',
  leaf: '#7FA83A',
  gold: '#E8A93A',
  ochre: '#A8740F',
  cream: '#F3E7CC',
  paper: '#F6F1E6',
  ice: '#E6ECEA',
  rust: '#C2582E',
  grey: '#8C9088',
} as const;

export function alpha(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

/** Compact counts for on-scene labels: 1.2K, 3.4M, 5.6e30. */
export function short(n: number): string {
  if (!Number.isFinite(n)) return '∞';
  const a = Math.abs(n);
  if (a < 1000) return String(Math.floor(n));
  if (a < 1e6) return `${(n / 1e3).toFixed(1)}K`;
  if (a < 1e9) return `${(n / 1e6).toFixed(1)}M`;
  if (a < 1e12) return `${(n / 1e9).toFixed(1)}B`;
  return n.toExponential(1).replace('+', '');
}

/** A sprout glyph: a stem and two leaves, `h` tall, grown by `g` (0..1). */
export function sprout(ctx: CanvasRenderingContext2D, x: number, y: number, h: number, g: number) {
  const top = y - h * (0.35 + 0.65 * g);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, top);
  ctx.stroke();
  const leaf = h * 0.28 * (0.4 + 0.6 * g);
  ctx.beginPath();
  ctx.ellipse(x - leaf * 0.6, top + leaf * 0.2, leaf * 0.6, leaf * 0.28, -0.5, 0, Math.PI * 2);
  ctx.ellipse(x + leaf * 0.6, top + leaf * 0.35, leaf * 0.6, leaf * 0.28, 0.5, 0, Math.PI * 2);
  ctx.fill();
}

/** Season tints: spring green, summer gold, autumn rust, winter ice. */
export const SEASON_INK = [INK.leaf, INK.gold, INK.rust, INK.ice] as const;
