import { useEffect, useRef, type ReactNode } from 'react';

export interface ConfirmDialogProps {
  title: string;
  children?: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm(): void;
  onCancel(): void;
  disabled?: boolean;
  danger?: boolean;
}

export function ConfirmDialog({
  title,
  children,
  confirmLabel,
  cancelLabel = 'Cancel',
  onConfirm,
  onCancel,
  disabled,
  danger,
}: ConfirmDialogProps) {
  const cancel = useRef<HTMLButtonElement>(null);
  useEffect(() => cancel.current?.focus(), []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      data-testid="confirm-dialog"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[var(--scrim)] p-4"
    >
      <div className="w-full max-w-sm rounded-theme border border-line bg-panel p-4">
        <h2 className="font-heading text-lg font-semibold text-ink">{title}</h2>
        {children && <div className="mt-2 text-sm text-dim">{children}</div>}
        <div className="mt-4 flex justify-end gap-2">
          <button
            ref={cancel}
            type="button"
            onClick={onCancel}
            className="min-h-[44px] rounded-theme border border-line px-4 text-sm text-ink"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={disabled}
            data-testid="confirm-yes"
            className={`min-h-[44px] rounded-theme border px-4 text-sm font-bold disabled:opacity-40 ${
              danger ? 'border-danger text-danger' : 'border-accent text-accent shadow-glow'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
