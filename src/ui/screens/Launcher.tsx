import { useMemo, useState, type ReactNode } from 'react';
import { formatDuration } from '../../engine/decimal';
import { browserStorage, readMeta, readSave } from '../../engine/save/storage';
import type { PackId, ThemeTokens } from '../../engine/types';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { themeVars } from '../theme';
import { navigate } from '../useHashRoute';
import { Settings } from './Settings';

export interface LauncherCard {
  id: PackId;
  title: string;
  tagline: string;
  premise: string;
  theme: ThemeTokens;
  /** Act names, for the save summary. */
  acts: string[];
  prestigeName: string;
  achievementCount: number;
}

interface SaveSummary {
  time: number;
  act: number;
}

function summarize(id: PackId): SaveSummary | null {
  const raw = readSave(browserStorage(), id) as {
    state?: { time?: unknown; act?: unknown };
  } | null;
  const state = raw?.state;
  if (!state || typeof state.time !== 'number' || typeof state.act !== 'number') return null;
  return { time: state.time, act: state.act };
}

export interface LauncherProps {
  cards: LauncherCard[];
  /** Looping miniature of a game's first scene. */
  preview?(card: LauncherCard): ReactNode;
  /** Extra content under a card (the prestige tree). */
  extra?(card: LauncherCard): ReactNode;
}

/** Two large cards, one per game, each with its own theme, save summary and prestige count. */
export function Launcher({ cards, preview, extra }: LauncherProps) {
  const [overlay, setOverlay] = useState<null | 'settings' | 'about'>(null);
  const meta = useMemo(() => readMeta(browserStorage()), []);
  return (
    <main className="mx-auto flex min-h-full max-w-5xl flex-col gap-6 p-4 md:p-8">
      <header className="pt-4 text-center">
        <h1 className="font-heading text-3xl font-semibold tracking-[0.3em] text-ink">IDLECLIPS</h1>
        <p className="mt-1 text-sm text-dim">
          Two separate idle games on one console. Each keeps its own save.
        </p>
      </header>
      <div className="grid flex-1 grid-cols-1 content-start gap-4 md:grid-cols-2">
        {cards.map((card) => {
          const save = summarize(card.id);
          const prestige = meta.prestige[card.id]?.currency ?? 0;
          const runs = meta.runsFinished[card.id] ?? 0;
          const earned = Object.keys(meta.achievements[card.id] ?? {}).length;
          return (
            <section
              key={card.id}
              style={themeVars(card.theme)}
              className="themed flex flex-col rounded-theme border border-line bg-panel p-4"
              data-testid={`card-${card.id}`}
            >
              <div className="aspect-[16/10] w-full overflow-hidden rounded-theme border border-line bg-bg">
                {preview?.(card)}
              </div>
              <h2 className="mt-4 font-heading text-2xl font-semibold text-accent">{card.title}</h2>
              <p className="mt-1 text-ink">{card.tagline}</p>
              <p className="mt-1 text-sm text-dim">{card.premise}</p>
              <p
                className="num mt-3 min-h-[2.5rem] text-xs text-dim"
                data-testid={`summary-${card.id}`}
              >
                {save ? (
                  <>
                    Act {save.act} · {card.acts[save.act - 1] ?? 'Ending'} ·{' '}
                    {formatDuration(save.time)} played
                    <br />
                  </>
                ) : (
                  <>
                    No save yet
                    <br />
                  </>
                )}
                {earned} of {card.achievementCount} achievements
                {runs > 0 &&
                  ` · ${runs} run${runs === 1 ? '' : 's'} finished · ${prestige} ${card.prestigeName}`}
              </p>
              <button
                type="button"
                onClick={() => navigate(card.id)}
                data-testid={`play-${card.id}`}
                className="mt-3 min-h-[48px] rounded-theme border border-accent bg-raised px-4 py-2 font-heading font-semibold uppercase tracking-widest text-accent shadow-glow transition-transform duration-theme ease-theme active:scale-[0.98]"
              >
                {save ? 'Continue' : 'New game'}
              </button>
              <button
                type="button"
                onClick={() => navigate(`${card.id}/classic`)}
                data-testid={`classic-${card.id}`}
                className="num mt-1 min-h-[44px] self-center px-3 text-xs text-dim underline hover:text-ink"
              >
                Classic text version
              </button>
              {extra?.(card)}
            </section>
          );
        })}
      </div>
      <footer className="flex items-center justify-center gap-4 pb-4 text-sm">
        <button
          type="button"
          className="min-h-[44px] px-3 text-dim underline hover:text-ink"
          onClick={() => setOverlay('settings')}
        >
          Settings
        </button>
        <button
          type="button"
          className="min-h-[44px] px-3 text-dim underline hover:text-ink"
          onClick={() => setOverlay('about')}
        >
          About
        </button>
      </footer>
      {overlay === 'settings' && <Settings onClose={() => setOverlay(null)} />}
      {overlay === 'about' && (
        <ConfirmDialog
          title="About"
          confirmLabel="Close"
          cancelLabel="Back"
          onConfirm={() => setOverlay(null)}
          onCancel={() => setOverlay(null)}
        >
          IdleClips and Verdant Protocol are original games, inspired by the structure of Universal
          Paperclips by Frank Lantz. They share no code, text, names or assets with it. No accounts,
          no tracking: progress is saved only in this browser.
        </ConfirmDialog>
      )}
    </main>
  );
}
