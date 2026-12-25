import { useEffect, useRef } from 'react';
import type { FrenzyView } from '../../engine/modules/frenzy';
import { useBundle, useFormat, useSnap } from '../hooks';
import { act } from '../store';

const tone = (value: number) =>
  value >= 100
    ? 'border-ink bg-accent2 text-bg scale-110'
    : value >= 25
      ? 'border-accent bg-accent text-bg'
      : value >= 5
        ? 'border-accent2 bg-raised text-accent2'
        : 'border-line bg-raised text-ink';

const press = (target: string) => act({ type: 'click', target });

/** The click-fast challenge: an offer, then items that have to be caught before they vanish. */
export function ClipRush() {
  const { pack } = useBundle();
  const view = useSnap((s) => (s.minigames.frenzy as FrenzyView | null | undefined) ?? null);
  const format = useFormat();
  const box = useRef<HTMLDivElement>(null);
  const running = view?.phase === 'run';
  // The items are gone in under two seconds, so the field must not start off screen.
  useEffect(() => {
    if (running) box.current?.scrollIntoView({ block: 'center' });
  }, [running]);
  if (!view) return null;
  const title = pack.text['frenzy.title'] ?? 'Rush';
  return (
    <div
      ref={box}
      // On a phone the pinned scene would cover the field, so it floats above the tab bar.
      className={`shrink-0 rounded-theme border-2 border-accent bg-panel px-3 py-2 ${running ? 'max-md:fixed max-md:inset-x-2 max-md:bottom-[72px] max-md:z-40' : ''}`}
      data-testid="frenzy"
    >
      <div className="flex min-h-[32px] items-center gap-2">
        <span className="font-heading text-sm font-semibold uppercase tracking-widest text-accent">
          {title}
        </span>
        <span className="min-w-0 flex-1 text-xs text-dim">
          {view.phase === 'offer'
            ? pack.text['frenzy.offer']
            : `+${format(view.gained, 'int')} from ${view.caught}`}
        </span>
        <span className="num text-xs text-dim">{Math.ceil(view.left)} s</span>
        {view.phase === 'offer' && (
          <button
            type="button"
            data-testid="frenzy-start"
            onClick={() => press('frenzy.start')}
            className="min-h-[44px] rounded-theme border border-accent bg-raised px-4 font-bold text-accent shadow-glow"
          >
            Start
          </button>
        )}
      </div>
      {view.phase === 'run' && (
        <div className="relative mt-1 h-44 touch-manipulation overflow-hidden rounded-theme bg-bg">
          {view.items.map((item) => (
            <button
              key={item.id}
              type="button"
              data-testid="frenzy-item"
              aria-label={`Catch a clip worth ${item.value}`}
              // Caught on the press, not the release: these vanish quickly.
              onPointerDown={() => press(`frenzy:${item.id}`)}
              onClick={(e) => {
                if (e.detail === 0) press(`frenzy:${item.id}`);
              }}
              style={{
                left: `calc(${item.x} * (100% - 52px))`,
                top: `calc(${item.y} * (100% - 52px))`,
              }}
              className={`num absolute h-[52px] w-[52px] select-none rounded-full border-2 text-sm font-bold ${tone(item.value)}`}
            >
              x{item.value}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
