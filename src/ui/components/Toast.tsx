import { AnimatePresence, motion } from 'motion/react';
import { dismissToast, useUi } from '../store';
import { TrophyIcon } from './icons';

const TONE_CLASS: Record<string, string> = {
  info: 'border-line',
  good: 'border-good',
  warn: 'border-accent2',
  story: 'border-accent',
  trophy: 'border-accent2',
  error: 'border-danger',
};

/**
 * Bottom right on desktop, top on phones. Achievement toasts carry a trophy and last 5 s. Not a
 * live region itself: the game view's polite region announces the same events once.
 */
export function ToastStack() {
  const toasts = useUi((s) => s.toasts);
  return (
    <div className="pointer-events-none fixed inset-x-2 top-16 z-40 flex flex-col items-center gap-2 md:inset-x-auto md:bottom-4 md:right-4 md:top-auto md:items-end">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.button
            key={t.id}
            type="button"
            layout
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            onClick={() => dismissToast(t.id)}
            className={`pointer-events-auto flex max-w-sm items-center gap-3 rounded-theme border bg-raised px-3 py-2 text-left shadow-lg ${TONE_CLASS[t.tone] ?? 'border-line'}`}
          >
            {t.tone === 'trophy' && <TrophyIcon className="shrink-0 text-accent2" />}
            <span>
              <span className="block text-sm font-medium text-ink">{t.text}</span>
              {t.detail && <span className="block text-xs text-dim">{t.detail}</span>}
            </span>
          </motion.button>
        ))}
      </AnimatePresence>
    </div>
  );
}
