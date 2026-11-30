import { useState } from 'react';
import { formatDuration } from '../../engine/decimal';
import type { LogEntry } from '../../engine/types';
import { useSnap } from '../hooks';

const TONE: Record<LogEntry['tone'], string> = {
  info: 'text-dim',
  good: 'text-good',
  warn: 'text-accent2',
  story: 'text-accent',
};

/** The last 3 log lines; click to expand to the last 50. */
export function ConsoleStrip({ lines = 3, className }: { lines?: number; className?: string }) {
  const log = useSnap((s) => s.log);
  const [open, setOpen] = useState(false);
  const shown = open ? log.slice().reverse() : log.slice(-lines);
  return (
    <button
      type="button"
      onClick={() => setOpen((o) => !o)}
      aria-expanded={open}
      aria-label={open ? 'Collapse console log' : 'Expand console log'}
      data-testid="console"
      className={`block w-full rounded-theme border border-line bg-panel px-3 py-2 text-left ${className ?? ''}`}
    >
      <div
        className={`num flex flex-col gap-0.5 text-xs ${open ? 'max-h-64 overflow-y-auto' : ''}`}
        style={{ minHeight: `${lines * 1.25}rem` }}
      >
        {shown.length === 0 && <span className="text-dim">&gt; _</span>}
        {shown.map((l, i) => (
          <span key={`${l.t}-${i}`} className={`${TONE[l.tone]} ${open ? '' : 'truncate'}`}>
            <span className="text-dim">{open ? `${formatDuration(l.t)} ` : '> '}</span>
            {l.text}
          </span>
        ))}
      </div>
    </button>
  );
}
