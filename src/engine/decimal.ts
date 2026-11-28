import Decimal from 'break_infinity.js';

export { Decimal };
export type DecimalSource = Decimal | number | string;

export const ZERO = new Decimal(0);
export const ONE = new Decimal(1);

export function D(value: DecimalSource): Decimal {
  return value instanceof Decimal ? value : new Decimal(value);
}

export type NumberStyle = 'short' | 'scientific' | 'words';
export type NumberKind = 'number' | 'int' | 'money' | 'percent' | 'mult';

const SHORT = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];
const WORDS = [
  '',
  'thousand',
  'million',
  'billion',
  'trillion',
  'quadrillion',
  'quintillion',
  'sextillion',
  'septillion',
  'octillion',
  'nonillion',
  'decillion',
];

function group(n: number, decimals: number): string {
  const fixed = n.toFixed(decimals);
  const [whole, frac] = fixed.split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return frac ? `${grouped}.${frac}` : grouped;
}

function scientific(d: Decimal): string {
  let m = d.mantissa;
  let e = d.exponent;
  if (Math.abs(m) >= 9.995) {
    m /= 10;
    e += 1;
  }
  return `${m.toFixed(2)}e${e}`;
}

/** Magnitude formatting without unit decoration. `decimals` applies below 1,000,000. */
function magnitude(d: Decimal, style: NumberStyle, decimals: number): string {
  const abs = d.abs();
  if (abs.lt(1e6)) return group(d.toNumber(), decimals);
  if (style === 'scientific') return scientific(d);
  const tier = Math.floor(abs.exponent / 3);
  const table = style === 'words' ? WORDS : SHORT;
  if (tier >= table.length) return scientific(d);
  let scaled = d.div(Decimal.pow(10, tier * 3)).toNumber();
  // 999.999 would print as 1000.00; bump it into the next tier instead.
  if (Math.abs(scaled) >= 999.995) {
    if (tier + 1 >= table.length) return scientific(d);
    scaled /= 1000;
    return `${scaled.toFixed(2)} ${table[tier + 1]}`;
  }
  return `${scaled.toFixed(2)} ${table[tier]}`;
}

/**
 * Display formatting shared by the whole UI.
 * - `int`: whole units (floored), grouped below a million.
 * - `number`: up to 2 decimals below 1,000, whole above.
 * - `money`: `$` prefix, 2 decimals below a million.
 * - `percent`: value 0.67 prints as `67%`.
 * - `mult`: `x1.84`.
 */
export function formatNumber(
  value: DecimalSource,
  style: NumberStyle = 'short',
  kind: NumberKind = 'number',
): string {
  const d = D(value);
  if (!Number.isFinite(d.mantissa) || !Number.isFinite(d.exponent)) return '∞';
  switch (kind) {
    case 'int':
      return magnitude(d.abs().lt(1e6) ? d.floor() : d, style, 0);
    case 'money': {
      const body = magnitude(d.abs(), style, 2);
      return `${d.lt(0) ? '-' : ''}$${body}`;
    }
    case 'percent':
      return `${magnitude(d.mul(100), style, d.abs().lt(0.1) && !d.eq(0) ? 1 : 0)}%`;
    case 'mult':
      return `x${magnitude(d, style, 2)}`;
    default: {
      const abs = d.abs();
      const decimals = abs.lt(1000) && !abs.eq(abs.floor()) ? (abs.lt(10) ? 2 : 1) : 0;
      return magnitude(d, style, decimals);
    }
  }
}

/** Seconds as `m:ss` or `h:mm:ss`. */
export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`;
}
