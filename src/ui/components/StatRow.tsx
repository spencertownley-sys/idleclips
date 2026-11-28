import type { ReactNode } from 'react';
import { D, type NumberKind } from '../../engine/decimal';
import { useFormat } from '../hooks';
import { NumberTicker } from './NumberTicker';

export interface StatRowProps {
  icon?: ReactNode;
  label: string;
  value: string | number;
  kind?: NumberKind;
  unit?: string;
  /** Per-second rate as a Decimal string. Omit or pass "0" to hide it. */
  rate?: string;
  cap?: string;
  testId?: string;
}

/** Icon, label, ticking number, and a dim per-second rate that turns good or danger by sign. */
export function StatRow({
  icon,
  label,
  value,
  kind = 'int',
  unit,
  rate,
  cap,
  testId,
}: StatRowProps) {
  const format = useFormat();
  const r = rate ? D(rate) : undefined;
  const showRate = r && !r.eq(0);
  return (
    <div className="flex min-h-[28px] items-center gap-2" data-testid={testId}>
      {icon && <span className="text-dim">{icon}</span>}
      <span className="text-sm text-dim">{label}</span>
      <span className="ml-auto flex items-baseline gap-1 text-right">
        <NumberTicker value={value} kind={kind} className="text-ink" />
        {cap !== undefined && <span className="num text-xs text-dim">/ {format(cap, 'int')}</span>}
        {unit && <span className="text-xs text-dim">{unit}</span>}
      </span>
      {showRate && (
        <span
          className={`num w-[84px] shrink-0 text-right text-xs ${r.gt(0) ? 'text-good' : 'text-danger'}`}
        >
          {r.gt(0) ? '+' : '−'}
          {format(r.abs(), kind === 'money' ? 'money' : 'number')}/s
        </span>
      )}
    </div>
  );
}
