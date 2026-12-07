import { lazy, Suspense, useEffect, useState } from 'react';
import { createEngine } from '../../engine';
import { catchUp, offlineSeconds } from '../../engine/offline';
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
  /** 0..1 while time away is being played back, null otherwise. */
  const [catching, setCatching] = useState<{ fraction: number; away: number } | null>(null);
  const bound = useUi((s) => s.bundle !== null && s.snap !== null);

  useEffect(() => {
    let cancelled = false;
    let unbind: (() => void) | undefined;
    load().then(
      async (bundle) => {
        if (cancelled) return;
        const storage = browserStorage();
        const save = (readSave(storage, bundle.pack.id) as SaveFile | null) ?? undefined;
        const created = createEngine(bundle.pack, {
          save,
          meta: readMeta(storage),
          storage,
          debug: !!import.meta.env.VITE_DEBUG,
        });
        // Offline progress: play back the time away before the live loop starts.
        const away = save ? offlineSeconds(save.savedAt, Math.floor(Date.now() / 1000)) : 0;
        let summary = null;
        if (away > 0) {
          setCatching({ fraction: 0, away });
          summary = await catchUp(created, bundle.pack, away, {
            onProgress: (fraction) => {
              if (!cancelled) setCatching({ fraction, away });
            },
            yieldNow: () => new Promise((resolve) => window.setTimeout(resolve, 0)),
          });
          if (cancelled) return;
          setCatching(null);
        }
        unbind = bindEngine(created, bundle);
        if (summary && summary.played >= 60) useUi.setState({ welcome: summary });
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
  if (catching) {
    const hours = Math.floor(catching.away / 3600);
    const minutes = Math.floor((catching.away % 3600) / 60);
    return (
      <main
        className="flex min-h-full flex-col items-center justify-center gap-3 p-6"
        role="status"
      >
        <p className="num text-sm text-dim">
          &gt; you were away {hours > 0 ? `${hours} h ` : ''}
          {minutes} min. catching up_
        </p>
        <div className="h-1 w-56 overflow-hidden rounded-full bg-line/30" aria-hidden="true">
          <div
            className="h-full origin-left bg-accent"
            style={{ transform: `scaleX(${catching.fraction})` }}
          />
        </div>
      </main>
    );
  }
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
