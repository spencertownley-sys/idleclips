import { motion } from 'motion/react';
import { useEffect, useRef, type ReactNode } from 'react';
import type { FinalePrompt } from '../../engine/types';

/** End-of-run credits: the ending's art, a few lines, the prestige reward and "begin again". */
export function Finale({
  prompt,
  art,
  onAgain,
  againLabel,
}: {
  prompt: FinalePrompt;
  art: ReactNode;
  onAgain(): void;
  againLabel: string;
}) {
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const id = window.setTimeout(() => button.current?.focus(), 1200);
    return () => window.clearTimeout(id);
  }, []);
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="finale-title"
      data-testid="finale"
      className="fixed inset-0 z-[65] overflow-y-auto bg-bg"
    >
      <div className="mx-auto flex min-h-full max-w-3xl flex-col gap-6 p-6">
        <div className="aspect-[16/9] w-full overflow-hidden rounded-theme">{art}</div>
        <h2 id="finale-title" className="font-heading text-4xl font-bold text-ink">
          {prompt.title}
        </h2>
        <div className="flex flex-col gap-3">
          {prompt.lines.map((line, i) => (
            <motion.p
              key={i}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 + i * 0.6 }}
              className={i >= prompt.lines.length - 2 ? 'text-sm text-dim' : 'text-lg text-ink'}
            >
              {line}
            </motion.p>
          ))}
        </div>
        <p className="num text-lg font-bold text-accent">{prompt.reward}</p>
        <button
          ref={button}
          type="button"
          data-testid="finale-again"
          onClick={onAgain}
          className="min-h-[52px] self-start rounded-theme bg-accent px-6 font-heading text-lg font-bold text-white shadow-glow"
        >
          {againLabel}
        </button>
      </div>
    </div>
  );
}
