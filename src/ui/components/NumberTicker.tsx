import { useEffect, useLayoutEffect, useRef } from 'react';
import { D, Decimal, formatNumber, type NumberKind, type NumberStyle } from '../../engine/decimal';
import { useUi } from '../store';

const EASE_MS = 100;

interface Ticker {
  el: HTMLElement;
  from: Decimal;
  to: Decimal;
  start: number;
  shown: string;
  kind: NumberKind;
  style: NumberStyle;
  settled: boolean;
}

const tickers = new Set<Ticker>();
let frame: number | undefined;

function paint(t: Ticker, now: number): void {
  const k = Math.min(1, (now - t.start) / EASE_MS);
  const value = k >= 1 ? t.to : t.from.add(t.to.sub(t.from).mul(k));
  const text = formatNumber(value, t.style, t.kind);
  if (text !== t.shown) {
    t.shown = text;
    t.el.textContent = text;
  }
  t.settled = k >= 1;
}

function loop(now: number): void {
  let busy = false;
  for (const t of tickers) {
    if (t.settled) continue;
    paint(t, now);
    if (!t.settled) busy = true;
  }
  frame = busy ? requestAnimationFrame(loop) : undefined;
}

function wake(): void {
  if (frame === undefined) frame = requestAnimationFrame(loop);
}

export interface NumberTickerProps {
  /** Decimal string from a snapshot, or a plain number. */
  value: string | number;
  kind?: NumberKind;
  className?: string;
}

/**
 * A number that never jumps: it eases to each new value over 100 ms inside one shared rAF loop,
 * writing `textContent` directly so React is not involved per frame.
 */
export function NumberTicker({ value, kind = 'number', className }: NumberTickerProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const ticker = useRef<Ticker | null>(null);
  const style = useUi((s) => s.settings.numberFormat);
  const reduced = useUi((s) => s.settings.reducedMotion);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const start = D(value);
    const t: Ticker = {
      el,
      from: start,
      to: start,
      start: 0,
      shown: '',
      kind,
      style,
      settled: false,
    };
    paint(t, EASE_MS);
    ticker.current = t;
    tickers.add(t);
    return () => {
      tickers.delete(t);
      ticker.current = null;
    };
    // Mount only: later changes flow through the effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const t = ticker.current;
    if (!t) return;
    const now = performance.now();
    const k = Math.min(1, (now - t.start) / EASE_MS);
    t.from = reduced ? D(value) : t.from.add(t.to.sub(t.from).mul(k));
    t.to = D(value);
    t.start = now;
    t.kind = kind;
    t.style = style;
    t.settled = false;
    wake();
  }, [value, kind, style, reduced]);

  return (
    <span
      ref={ref}
      className={`num ${className ?? ''}`}
      aria-live="off"
      tabIndex={-1}
      title={formatNumber(value, 'scientific', kind === 'money' ? 'money' : 'number')}
    />
  );
}
