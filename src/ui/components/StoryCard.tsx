import { useEffect, useState, type ReactNode } from 'react';
import type { EventPrompt } from '../../engine/types';
import { useUi } from '../store';

const CHARS_PER_SECOND = 40;

/**
 * Full-screen story beat: illustration on top, title, body typed on at 40 characters per second
 * (tap to skip), two choices. After a pick the result line shows before play resumes.
 */
export function StoryCard({
  prompt,
  art,
  onPick,
}: {
  prompt: EventPrompt;
  art: ReactNode;
  onPick(optionId: string): void;
}) {
  const reduced = useUi((s) => s.settings.reducedMotion);
  const [chars, setChars] = useState(reduced ? prompt.body.length : 0);
  const [picked, setPicked] = useState<string | null>(null);
  const done = chars >= prompt.body.length;

  useEffect(() => {
    if (done) return;
    const id = window.setInterval(
      () => setChars((c) => Math.min(prompt.body.length, c + 2)),
      2000 / CHARS_PER_SECOND,
    );
    return () => window.clearInterval(id);
  }, [done, prompt.body.length]);

  const result = prompt.options.find((o) => o.id === picked)?.result;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="story-title"
      data-testid="story-card"
      className="fixed inset-0 z-50 flex flex-col bg-bg"
      onClick={() => setChars(prompt.body.length)}
    >
      <div className="relative min-h-0 flex-[55] overflow-hidden border-b border-line">{art}</div>
      <div className="mx-auto flex w-full max-w-2xl flex-[45] flex-col gap-3 overflow-y-auto p-4 md:p-6">
        <h2
          id="story-title"
          className="font-heading text-xl font-semibold uppercase tracking-widest text-accent"
        >
          {prompt.title}
        </h2>
        <p className="min-h-[5.5rem] text-base leading-relaxed text-ink">
          <span className="sr-only">{prompt.body}</span>
          <span aria-hidden="true">{prompt.body.slice(0, chars)}</span>
          {!done && (
            <span aria-hidden="true" className="text-accent">
              ▌
            </span>
          )}
        </p>
        {picked === null ? (
          <div className="mt-auto grid grid-cols-1 gap-3 sm:grid-cols-2">
            {prompt.options.map((o) => (
              <button
                key={o.id}
                type="button"
                data-testid={`story-${o.id}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setChars(prompt.body.length);
                  setPicked(o.id);
                }}
                className="min-h-[48px] rounded-theme border border-line bg-panel px-4 py-2 text-left text-sm text-ink transition-[border-color,box-shadow] duration-theme ease-theme hover:border-accent hover:shadow-glow"
              >
                {o.label}
              </button>
            ))}
          </div>
        ) : (
          <div className="mt-auto flex flex-col gap-3">
            <p className="text-sm text-accent2">{result}</p>
            <button
              type="button"
              autoFocus
              data-testid="story-continue"
              onClick={(e) => {
                e.stopPropagation();
                onPick(picked);
              }}
              className="min-h-[48px] rounded-theme border border-accent bg-raised px-4 py-2 font-heading font-semibold text-accent shadow-glow"
            >
              Continue
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
