import { motion } from 'motion/react';
import type { ReactNode } from 'react';
import { useUi } from '../store';

export interface PanelProps {
  title: string;
  children: ReactNode;
  /** Controls on the right of the title bar (bulk selector, toggles). */
  actions?: ReactNode;
  testId?: string;
  className?: string;
}

/** Titled card. Enters by scaling from 0.96 and fading, with a themed sweep across it. */
export function Panel({ title, children, actions, testId, className }: PanelProps) {
  const sweep = useUi((s) => s.bundle?.pack.theme.sweep ?? 'scan');
  const reduced = useUi((s) => s.settings.reducedMotion);
  return (
    <motion.section
      layout="position"
      initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: reduced ? 0.12 : 0.26, ease: [0.2, 0, 0, 1] }}
      className={`relative overflow-hidden rounded-theme border border-line bg-panel ${className ?? ''}`}
      data-testid={testId}
      aria-label={title}
    >
      {!reduced && (
        <span
          aria-hidden="true"
          className={
            sweep === 'scan'
              ? 'pointer-events-none absolute inset-x-0 top-0 h-1/3 bg-gradient-to-b from-transparent via-accent/20 to-transparent'
              : 'pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-accent/20 to-transparent'
          }
          style={{
            animation: `${sweep === 'scan' ? 'scan-sweep' : 'leaf-wipe'} 700ms var(--ease) 1 both`,
          }}
        />
      )}
      <header className="flex min-h-[36px] items-center justify-between gap-2 border-b border-line px-4 py-1.5">
        <h3 className="font-heading text-xs font-semibold uppercase tracking-[0.18em] text-dim">
          {title}
        </h3>
        {actions}
      </header>
      <div className="flex flex-col gap-2 p-4">{children}</div>
    </motion.section>
  );
}
