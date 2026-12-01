import { lazy, Suspense, useCallback } from 'react';
import { games } from './games/manifest';
import type { GameBundle } from './ui/bundle';
import { ErrorBoundary } from './ui/screens/ErrorBoundary';
import { GameHost } from './ui/screens/GameHost';
import { Launcher } from './ui/screens/Launcher';
import { PrestigeTree } from './ui/screens/PrestigeTree';
import { useHashRoute, useHashView } from './ui/useHashRoute';

/** Each game and its scenes load on demand, so the launcher stays small. */
const loaders: Record<string, (() => Promise<GameBundle>) | undefined> = {
  clips: () => import('./games/clips').then((m) => m.clipsBundle),
  verdant: () => import('./games/verdant').then((m) => m.verdantBundle),
};

const previews: Record<string, ReturnType<typeof lazy> | undefined> = {
  clips: lazy(() => import('./games/clips/preview').then((m) => ({ default: m.ClipsPreview }))),
  verdant: lazy(() =>
    import('./games/verdant/preview').then((m) => ({ default: m.VerdantPreview })),
  ),
};

export function App() {
  const route = useHashRoute();
  const view = useHashView() === 'classic' ? 'classic' : 'modern';
  const game = games.find((g) => g.id === route);
  const loader = game ? loaders[game.id] : undefined;
  const load = useCallback(
    () => (loader ? loader() : Promise.reject(new Error('unknown game'))),
    [loader],
  );
  return (
    <ErrorBoundary key={`${route}/${view}`}>
      {game && loader ? (
        <GameHost key={`${game.id}/${view}`} load={load} view={view} />
      ) : game ? (
        <main className="flex min-h-full flex-col items-center justify-center gap-4 p-8 text-center">
          <p className="font-heading text-xl">{game.title} is still being built.</p>
          <a className="text-accent underline" href="#/">
            Back to the launcher
          </a>
        </main>
      ) : (
        <Launcher
          cards={games}
          extra={(card) => {
            const def = games.find((g) => g.id === card.id)?.prestige;
            return def ? <PrestigeTree packId={card.id} def={def} /> : null;
          }}
          preview={(card) => {
            const Preview = previews[card.id];
            return Preview ? (
              <Suspense fallback={null}>
                <Preview />
              </Suspense>
            ) : null;
          }}
        />
      )}
    </ErrorBoundary>
  );
}
