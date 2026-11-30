/** The screen-print inks, shared by every IdleClips scene. */
export const INK = {
  navy: '#1D2B4A',
  navyDeep: '#141E36',
  blue: '#4A6FA5',
  cream: '#F3E7CC',
  paper: '#F6F1E6',
  red: '#C23A26',
  redDark: '#8E2718',
  mustard: '#E8A93A',
  silver: '#C9CED8',
  violet: '#8A6BB8',
} as const;

export function alpha(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

/** A small paperclip glyph, stroked in the current style. */
export function clipGlyph(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  angle: number,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(-size, -size * 0.4);
  ctx.lineTo(size * 0.6, -size * 0.4);
  ctx.arc(size * 0.6, 0, size * 0.4, -Math.PI / 2, Math.PI / 2);
  ctx.lineTo(-size * 0.5, size * 0.4);
  ctx.stroke();
  ctx.restore();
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
