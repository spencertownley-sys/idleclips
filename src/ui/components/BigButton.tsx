import { useRef, useState } from 'react';
import { useUi } from '../store';

interface Pop {
  id: number;
  x: number;
  text: string;
}

export interface BigButtonProps {
  label: string;
  /** Returns the pop-up text ("+1") when the press did something, or null. */
  onPress(): string | null;
  disabled?: boolean;
  testId?: string;
}

/** The act's primary click target: 96 px tall, scales on press, each press pops a number. */
export function BigButton({ label, onPress, disabled, testId }: BigButtonProps) {
  const [pops, setPops] = useState<Pop[]>([]);
  const next = useRef(0);
  const reduced = useUi((s) => s.settings.reducedMotion);

  const press = (clientX?: number, rect?: DOMRect) => {
    const text = onPress();
    if (!text || reduced) return;
    const id = ++next.current;
    const x = clientX !== undefined && rect ? ((clientX - rect.left) / rect.width) * 100 : 50;
    setPops((p) => [...p.slice(-7), { id, x: Math.max(8, Math.min(92, x)), text }]);
    window.setTimeout(() => setPops((p) => p.filter((q) => q.id !== id)), 600);
  };

  return (
    <button
      type="button"
      data-testid={testId}
      data-big-button
      aria-disabled={disabled}
      onPointerDown={(e) => {
        if (e.button === 0) press(e.clientX, e.currentTarget.getBoundingClientRect());
      }}
      onClick={(e) => {
        if (e.detail === 0) press();
      }}
      className={[
        'relative h-24 w-full shrink-0 select-none rounded-theme border-2 font-heading text-xl font-semibold uppercase tracking-[0.2em]',
        'transition-transform duration-75 active:scale-[0.97]',
        disabled
          ? 'border-line text-dim'
          : 'border-accent bg-[var(--big-bg)] text-[var(--big-fg)] shadow-glow',
      ].join(' ')}
    >
      {label}
      {pops.map((p) => (
        <span
          key={p.id}
          aria-hidden="true"
          className="num pointer-events-none absolute top-2 text-base font-bold text-[var(--big-fg)]"
          style={{ left: `${p.x}%`, animation: 'pop-rise 600ms ease-out both' }}
        >
          {p.text}
        </span>
      ))}
    </button>
  );
}
