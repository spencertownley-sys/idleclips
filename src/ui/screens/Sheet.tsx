import { motion } from 'motion/react';
import { useEffect, useRef, type ReactNode } from 'react';
import { CloseIcon } from '../components/icons';

/** Full-height overlay sheet with a title bar and a close button. Esc closes it. */
export function Sheet({
  title,
  onClose,
  children,
  testId,
}: {
  title: string;
  onClose(): void;
  children: ReactNode;
  testId?: string;
}) {
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => close.current?.focus(), []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      data-testid={testId}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.12 }}
      className="fixed inset-0 z-40 flex justify-center overflow-y-auto bg-bg/95"
    >
      <div className="flex min-h-full w-full max-w-3xl flex-col p-4">
        <header className="mb-4 flex items-center justify-between">
          <h2 className="font-heading text-xl font-semibold uppercase tracking-widest text-ink">
            {title}
          </h2>
          <button
            ref={close}
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="flex h-11 w-11 items-center justify-center rounded-theme border border-line text-ink"
          >
            <CloseIcon />
          </button>
        </header>
        {children}
      </div>
    </motion.div>
  );
}
