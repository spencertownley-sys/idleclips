import { useEffect } from 'react';
import { useSnap, useBundle } from '../hooks';
import { useUi } from '../store';

/** How long a reaction shows before the resting mood returns. */
const REACTION_MS = 8000;

/** The narrator's portrait. Its mood rests on the game state and flashes on reactions. */
export function MascotPortrait({ className }: { className?: string }) {
  const { mascot } = useBundle();
  const resting = useSnap((s) => mascot?.resting(s) ?? '');
  const flash = useUi((s) => s.flash);

  useEffect(() => {
    if (!flash) return;
    const timer = setTimeout(() => useUi.setState({ flash: null }), REACTION_MS);
    return () => clearTimeout(timer);
  }, [flash]);

  if (!mascot) return null;
  const mood = flash?.mood ?? resting;
  return (
    <img
      src={mascot.moods[mood]}
      alt={`${mascot.name}, ${mood}`}
      data-testid="mascot"
      data-mood={mood}
      className={`shrink-0 rounded-theme border border-line object-cover ${className ?? ''}`}
    />
  );
}
