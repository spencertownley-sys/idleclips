import type { BattlesView } from '../../engine/modules/battles';
import { useSnap } from '../hooks';

/**
 * A strip showing the current battle: own ships from the left, enemy ships from the right,
 * each side shrinking as it takes losses. Shows the last result between battles.
 */
export function BattleStrip({ id = 'battles' }: { id?: string }) {
  const view = useSnap((s) => s.minigames[id] as BattlesView | undefined);
  if (!view?.unlocked) return null;
  const b = view.active;
  return (
    <div className="flex flex-col gap-2" data-testid="battle-strip" aria-live="polite">
      <div className="flex items-baseline justify-between text-sm">
        <span className="font-heading font-semibold text-ink">
          {b ? (b.name ?? 'Battle in progress') : 'No battle'}
        </span>
        <span className="num text-xs text-dim">
          {view.wins} won · {view.losses} lost{view.streak > 1 ? ` · streak ${view.streak}` : ''}
        </span>
      </div>
      <div className="relative h-16 overflow-hidden rounded-theme border border-line bg-raised">
        {b ? (
          <>
            <div className="absolute inset-y-0 left-0 flex w-1/2 flex-wrap content-center gap-[3px] p-2">
              {Array.from({ length: Math.min(60, b.ownShips) }, (_, i) => (
                <span
                  key={i}
                  className="block h-[6px] w-[10px] bg-[var(--text)]"
                  style={{ clipPath: 'polygon(0 0,100% 50%,0 100%)' }}
                />
              ))}
            </div>
            <div className="absolute inset-y-0 right-0 flex w-1/2 flex-row-reverse flex-wrap content-center gap-[3px] p-2">
              {Array.from({ length: Math.min(60, b.enemyShips) }, (_, i) => (
                <span
                  key={i}
                  className="block h-[6px] w-[10px] bg-enemy"
                  style={{ clipPath: 'polygon(100% 0,0 50%,100% 100%)' }}
                />
              ))}
            </div>
            <span className="absolute inset-y-2 left-1/2 w-[2px] -translate-x-1/2 bg-accent" />
          </>
        ) : (
          <p className="flex h-full items-center justify-center px-3 text-center text-sm text-dim">
            {view.last
              ? `${view.last.name ?? 'Last battle'}: ${view.last.won ? 'won' : 'lost'}, ${view.last.renown >= 0 ? '+' : ''}${view.last.renown} renown`
              : 'Battles begin once the Unbent number more than a million.'}
          </p>
        )}
      </div>
      {b && (
        <div className="flex gap-2 text-xs">
          <span className="flex-1">
            <span
              className="block h-2 rounded bg-[var(--text)]"
              style={{ width: `${Math.max(2, b.own * 100)}%` }}
            />
          </span>
          <span className="num text-dim">
            round {b.round}/{b.rounds}
          </span>
          <span className="flex flex-1 justify-end">
            <span
              className="block h-2 rounded bg-enemy"
              style={{ width: `${Math.max(2, b.enemy * 100)}%` }}
            />
          </span>
        </div>
      )}
    </div>
  );
}
