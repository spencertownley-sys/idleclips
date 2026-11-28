import { useCallback } from 'react';
import { games } from './games/manifest';
import type { GameBundle } from './ui/bundle';
import { ErrorBoundary } from './ui/screens/ErrorBoundary';
import { GameHost } from './ui/screens/GameHost';
import { Launcher } from './ui/screens/Launcher';
import { useHashRoute } from './ui/useHashRoute';

/** Each game and its scenes load on demand, so the launcher stays small. */
const loaders: Record<string, (() => Promise<GameBundle>) | undefined> = {};

export function App() {
  const route = useHashRoute();
  const game = games.find((g) => g.id === route);
  const loader = game ? loaders[game.id] : undefined;
  const load = useCallback(
    () => (loader ? loader() : Promise.reject(new Error('unknown game'))),
    [loader],
  );
  return (
    <ErrorBoundary key={route}>
      {game && loader ? (
        <GameHost key={game.id} load={load} />
      ) : game ? (
        <main className="flex min-h-full items-center justify-center p-8">
          <p className="font-heading text-xl">{game.title} is not built yet.</p>
        </main>
      ) : (
        <Launcher cards={games} />
      )}
    </ErrorBoundary>
  );
}
