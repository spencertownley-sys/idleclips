import type { ThemeTokens } from '../../engine/theme';
import { themeVars } from '../theme';
import { navigate } from '../useHashRoute';

export interface LauncherCard {
  id: string;
  title: string;
  tagline: string;
  premise: string;
  theme: ThemeTokens;
}

export function Launcher({ cards }: { cards: LauncherCard[] }) {
  return (
    <main className="mx-auto flex min-h-full max-w-5xl flex-col gap-6 p-4 md:p-8">
      <header className="pt-4 text-center">
        <h1 className="font-heading text-3xl font-semibold tracking-widest">IDLECLIPS</h1>
        <p className="mt-1 text-sm text-dim">Two idle games. One console. Separate saves.</p>
      </header>
      <div className="grid flex-1 grid-cols-1 gap-4 md:grid-cols-2">
        {cards.map((card) => (
          <section
            key={card.id}
            style={themeVars(card.theme)}
            className="themed flex flex-col rounded-theme border border-line bg-panel p-4"
            data-testid={`card-${card.id}`}
          >
            <div className="aspect-[16/10] w-full rounded-theme border border-line bg-bg" />
            <h2 className="mt-4 font-heading text-2xl font-semibold text-accent">{card.title}</h2>
            <p className="mt-1 text-ink">{card.tagline}</p>
            <p className="mt-1 text-sm text-dim">{card.premise}</p>
            <button
              type="button"
              onClick={() => navigate(card.id)}
              className="mt-4 min-h-[44px] rounded-theme border border-accent px-4 py-2 font-heading font-semibold text-accent shadow-glow"
            >
              New game
            </button>
          </section>
        ))}
      </div>
      <footer className="pb-4 text-center text-xs text-dim">
        Original games inspired by the structure of Universal Paperclips by Frank Lantz.
      </footer>
    </main>
  );
}
