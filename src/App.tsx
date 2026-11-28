import { games } from './games/manifest';
import { Launcher } from './ui/screens/Launcher';
import { useHashRoute } from './ui/useHashRoute';

export function App() {
  const route = useHashRoute();
  const game = games.find((g) => g.id === route);
  if (!game) return <Launcher cards={games} />;
  return (
    <main className="flex min-h-full items-center justify-center p-8">
      <p className="font-heading text-xl">{game.title} is not built yet.</p>
    </main>
  );
}
