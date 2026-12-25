import { useState } from 'react';
import type { AdviceView } from '../../engine/modules/advisor';
import { useBundle, useSnap } from '../hooks';
import { useGoal } from './Engage';

const key = (pack: string, act: number) => `idleclips.brief.${pack}.${act}`;

function seen(pack: string, act: number): boolean {
  try {
    return localStorage.getItem(key(pack, act)) === '1';
  } catch {
    return false;
  }
}

function markSeen(pack: string, act: number): void {
  try {
    localStorage.setItem(key(pack, act), '1');
  } catch {
    // Storage may be blocked; the briefing just shows again next time.
  }
}

/**
 * Stays at the top of the window: the most useful thing to do now, or how to reach the next goal.
 * Each act opens with a short briefing, which can be read again from here.
 */
export function AdviceBar({ className = '' }: { className?: string }) {
  const { pack } = useBundle();
  const tip = useSnap((s) => (s.minigames.advisor as AdviceView | null | undefined) ?? null);
  const goal = useGoal();
  const act = useSnap((s) => s.act);
  const brief = pack.text[`brief.${act}`];
  const [open, setOpen] = useState<Record<number, boolean>>({});
  const showBrief = !!brief && (open[act] ?? !seen(pack.id, act));
  const text = tip?.text ?? goal?.hint ?? '';
  if (!text && !brief) return null;
  const warn = tip?.tone === 'warn';
  return (
    <div
      className={`rounded-theme border-2 bg-panel px-3 py-1.5 ${warn ? 'border-accent2' : 'border-line'} ${className}`}
      data-testid="advice"
    >
      <div className="flex min-h-[32px] items-center gap-2">
        <span
          className={`font-heading text-[11px] font-semibold uppercase tracking-[0.2em] ${warn ? 'text-accent2' : 'text-accent'}`}
        >
          {warn ? 'Warning' : 'Advice'}
        </span>
        <span className="min-w-0 flex-1 text-sm text-ink" role="status">
          {text}
        </span>
        {brief && (
          <button
            type="button"
            aria-expanded={showBrief}
            data-testid="brief-toggle"
            onClick={() => {
              markSeen(pack.id, act);
              setOpen({ ...open, [act]: !showBrief });
            }}
            className="min-h-[32px] shrink-0 rounded-theme border border-line px-2 text-xs text-dim hover:text-ink"
          >
            {showBrief ? 'Got it' : 'This level'}
          </button>
        )}
      </div>
      {showBrief && (
        <p className="mt-1 border-t border-line pt-1 text-sm text-dim" data-testid="brief">
          {brief}
        </p>
      )}
    </div>
  );
}
