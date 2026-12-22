import { motion } from 'motion/react';
import { useEffect, useRef } from 'react';
import type { ChoicePrompt } from '../../engine/types';

/** 2 to 4 option cards side by side (stacked on phones). Requires a pick; cannot be dismissed. */
export function ChoiceModal({
  prompt,
  art,
  onPick,
}: {
  prompt: ChoicePrompt;
  /** Pictures by option id; cards without one show text only. */
  art?: Record<string, string>;
  onPick(optionId: string): void;
}) {
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => first.current?.focus(), [prompt.pointId]);
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="choice-title"
      data-testid="choice-modal"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[var(--scrim)] p-4"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-4xl"
      >
        <h2
          id="choice-title"
          className="mb-4 rounded-theme bg-panel px-4 py-2 text-center font-heading text-xl font-semibold tracking-widest text-accent"
        >
          {prompt.title}
        </h2>
        <div className="grid grid-cols-1 gap-3 md:auto-cols-fr md:grid-flow-col">
          {prompt.options.map((o, i) => (
            <button
              key={o.id}
              ref={i === 0 ? first : undefined}
              type="button"
              onClick={() => onPick(o.id)}
              data-testid={`choice-${o.id}`}
              className="flex min-h-[96px] items-center gap-3 rounded-theme border border-line bg-panel p-4 text-left md:flex-col md:items-stretch md:justify-start transition-[border-color,box-shadow,transform] duration-theme ease-theme hover:border-accent hover:shadow-glow active:scale-[0.98]"
            >
              {art?.[o.id] && (
                <img
                  src={art[o.id]}
                  alt=""
                  className="h-20 w-20 shrink-0 rounded-theme md:mx-auto md:h-auto md:w-full md:max-w-[220px]"
                />
              )}
              <span className="block">
                <span className="block font-heading text-lg font-semibold text-ink">{o.name}</span>
                <span className="mt-1 block text-sm text-dim">{o.description}</span>
              </span>
            </button>
          ))}
        </div>
      </motion.div>
    </div>
  );
}
