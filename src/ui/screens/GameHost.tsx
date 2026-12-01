import { lazy, Suspense, useEffect, useState } from 'react';
import { createEngine } from '../../engine';
import { browserStorage, readMeta, readSave } from '../../engine/save/storage';
import type { Engine, SaveFile } from '../../engine/types';
import type { GameBundle } from '../bundle';
import { bindEngine, useUi } from '../store';
import { GameView } from './GameView';

const ClassicView = lazy(() =>
  import('../classic/ClassicView').then((m) => ({ default: m.ClassicView })),
);

/** Loads a game bundle, builds its engine from the stored save, and binds it to the store. */
export function GameHost({
  load,
  view = 'modern',
}: {
  load: () => Promise<GameBundle>;
  /** `classic` shows the text view of the same game and save. */
  view?: 'modern' | 'classic';
}) {
  const [engine, setEngine] = useState<Engine | null>(null);
  const [failed, setFailed] = useState<Error | null>(null);
  const bound = useUi((s) => s.bundle !== null && s.snap !== null);

  useEffect(() => {
    let cancelled = false;
    let unbind: (() => void) | undefined;
    load().then(
      (bundle) => {
        if (cancelled) return;
        const storage = browserStorage();
        const created = createEngine(bundle.pack, {
          save: (readSave(storage, bundle.pack.id) as SaveFile | null) ?? undefined,
          meta: readMeta(storage),
          storage,
          debug: !!import.meta.env.VITE_DEBUG,
        });
        unbind = bindEngine(created, bundle);
        setEngine(created);
      },
      (err: unknown) => setFailed(err instanceof Error ? err : new Error(String(err))),
    );
    return () => {
      cancelled = true;
      unbind?.();
      setEngine(null);
    };
  }, [load]);

  if (failed) throw failed;
  if (!engine || !bound) {
    return (
      <main className="flex min-h-full items-center justify-center">
        <p className="num text-sm text-dim">&gt; loading_</p>
      </main>
    );
  }
  if (view === 'classic') {
    return (
      <Suspense fallback={null}>
        <ClassicView engine={engine} />
      </Suspense>
    );
  }
  return <GameView engine={engine} />;
}
