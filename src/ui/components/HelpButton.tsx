import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';

export interface HelpButtonProps {
  /** What the directions are about ("Market Desk"). */
  topic: string;
  lines: string[];
  /** The classic view wants a plain square button and box. */
  plain?: boolean;
}

const WIDTH = 300;
const GAP = 6;
const CLOSE_DELAY = 150;

/**
 * A "?" that shows directions: on hover with a mouse, on tap with a finger, and from the keyboard.
 * The box uses the popover top layer, so no panel can clip it, and keeps the theme around it.
 */
export function HelpButton({ topic, lines, plain = false }: HelpButtonProps) {
  const [open, setOpen] = useState(false);
  /** A click or tap keeps it open after the pointer leaves. */
  const pinned = useRef(false);
  const timer = useRef(0);
  const button = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const id = useId();

  const show = () => {
    window.clearTimeout(timer.current);
    setOpen(true);
  };
  const hide = useCallback(() => {
    window.clearTimeout(timer.current);
    pinned.current = false;
    setOpen(false);
  }, []);
  const leave = () => {
    if (pinned.current) return;
    timer.current = window.setTimeout(() => setOpen(false), CLOSE_DELAY);
  };

  useEffect(() => () => window.clearTimeout(timer.current), []);

  useLayoutEffect(() => {
    const el = box.current;
    const anchor = button.current;
    if (!open || !el || !anchor) return;
    el.setAttribute('popover', 'manual');
    el.showPopover?.();
    const at = anchor.getBoundingClientRect();
    const width = Math.min(WIDTH, window.innerWidth - 16);
    el.style.width = `${width}px`;
    el.style.left = `${Math.max(8, Math.min(at.right - width, window.innerWidth - width - 8))}px`;
    const height = el.offsetHeight;
    const below = at.bottom + GAP;
    const above = at.top - GAP - height;
    el.style.top = `${below + height > window.innerHeight - 8 && above >= 8 ? above : below}px`;
  }, [open, lines]);

  useEffect(() => {
    if (!open) return;
    const outside = (e: Event) => {
      const t = e.target as Node;
      if (!box.current?.contains(t) && !button.current?.contains(t)) hide();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      hide();
    };
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('scroll', outside, true);
    document.addEventListener('keydown', key, true);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('scroll', outside, true);
      document.removeEventListener('keydown', key, true);
    };
  }, [open, hide]);

  if (lines.length === 0) return null;
  return (
    <>
      <button
        ref={button}
        type="button"
        className={
          plain
            ? 'cl-btn cl-help'
            : '-my-2.5 -mr-2 grid h-11 w-11 shrink-0 place-items-center text-dim hover:text-accent'
        }
        aria-label={`How it works: ${topic}`}
        aria-expanded={open}
        aria-describedby={open ? id : undefined}
        onPointerEnter={(e) => e.pointerType === 'mouse' && show()}
        onPointerLeave={(e) => e.pointerType === 'mouse' && leave()}
        onFocus={(e) => e.currentTarget.matches(':focus-visible') && show()}
        onBlur={hide}
        onClick={() => {
          if (pinned.current) return hide();
          pinned.current = true;
          show();
        }}
      >
        {plain ? (
          '?'
        ) : (
          <span
            aria-hidden="true"
            className="grid h-5 w-5 place-items-center rounded-full border border-current text-xs font-bold leading-none"
          >
            ?
          </span>
        )}
      </button>
      {open && (
        <div
          ref={box}
          id={id}
          role="tooltip"
          data-testid="help"
          className={
            plain
              ? 'cl-helpbox'
              : 'fixed inset-auto z-50 m-0 max-h-[70vh] overflow-y-auto rounded-theme border-2 border-accent bg-panel p-3 text-left font-sans text-sm normal-case leading-snug tracking-normal text-ink shadow-lg'
          }
          onPointerEnter={() => window.clearTimeout(timer.current)}
          onPointerLeave={(e) => e.pointerType === 'mouse' && leave()}
        >
          {lines.map((line, i) => (
            <p key={i} className={i === 0 ? 'font-semibold' : 'mt-1.5'}>
              {line}
            </p>
          ))}
        </div>
      )}
    </>
  );
}
