import type { ReactNode } from 'react';

export interface DialProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  left: string;
  right: string;
  /** Formatted current value. */
  display: string;
  onChange(value: number): void;
  /** The two outcomes the dial trades between. */
  children?: ReactNode;
  testId?: string;
}

/** Drag or arrow keys. Shows both ends it trades between. */
export function Dial({
  label,
  value,
  min,
  max,
  step,
  left,
  right,
  display,
  onChange,
  children,
  testId,
}: DialProps) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div data-testid={testId}>
      <div className="mb-1 flex items-baseline justify-between text-xs">
        <span className="text-dim">{label}</span>
        <span className="num text-sm text-ink">{display}</span>
      </div>
      <div className="flex items-center gap-2">
        <span className="w-12 shrink-0 text-xs text-dim">{left}</span>
        <input
          type="range"
          aria-label={label}
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className="dial h-11 min-w-0 flex-1 cursor-pointer appearance-none bg-transparent"
          style={{ ['--pct' as string]: `${pct}%` }}
        />
        <span className="w-12 shrink-0 text-right text-xs text-dim">{right}</span>
      </div>
      {children && (
        <div className="mt-1 flex flex-wrap justify-between gap-x-4 text-xs text-dim">
          {children}
        </div>
      )}
    </div>
  );
}
