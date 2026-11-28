import type { TournamentView } from '../../engine/modules/tournament';
import { useBundle, useFormat, useSnap } from '../hooks';
import { act } from '../store';

const PLACE = ['', '1st', '2nd', '3rd'];

/** 2 x 2 payoff grid, strategy tiles with racing score bars, a pick to back, and Run. */
export function TournamentBoard() {
  const { pack } = useBundle();
  const view = useSnap((s) => s.minigames.tournament as TournamentView | undefined);
  const format = useFormat();
  if (!view?.unlocked) return null;
  const running = view.phase === 'running';
  const top = Math.max(1, ...view.strategies.map((s) => s.score));
  const nameOf = (id: string) => pack.resources.find((r) => r.id === id)?.name.toLowerCase() ?? id;
  const prize = nameOf(view.prize);
  const grid = view.grid;
  return (
    <div className="flex flex-col gap-3" data-testid="tournament">
      <div className="flex flex-wrap items-start gap-4">
        <div>
          <p className="mb-1 text-[11px] uppercase tracking-widest text-dim">
            Payoffs (row, column)
          </p>
          <table className="num border-collapse text-center text-sm" aria-label="Payoff grid">
            <thead>
              <tr>
                <th className="w-8" />
                <th className="w-16 font-normal text-dim">A</th>
                <th className="w-16 font-normal text-dim">B</th>
              </tr>
            </thead>
            <tbody>
              {[0, 1].map((r) => (
                <tr key={r}>
                  <th className="font-normal text-dim">{r === 0 ? 'A' : 'B'}</th>
                  {[0, 1].map((c) => (
                    <td key={c} className="border border-line bg-raised px-2 py-2 text-ink">
                      {grid ? (
                        <>
                          <span className="text-accent">{grid[r][c][0]}</span>,{' '}
                          <span className="text-accent2">{grid[r][c][1]}</span>
                        </>
                      ) : (
                        '·'
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="min-w-[180px] flex-1 text-sm">
          {view.last ? (
            <p className="text-dim">
              Last run: backed{' '}
              <span className="text-ink">
                {view.last.place <= 3 ? PLACE[view.last.place] : `${view.last.place}th`}
              </span>
              , beat {view.last.beaten},{' '}
              <span className="num text-good">
                +{format(view.last.amount, 'int')} {prize}
              </span>
              {running && ' (playing out)'}
            </p>
          ) : (
            <p className="text-dim">Pick a strategy to back, then run the tournament.</p>
          )}
          {view.streak > 1 && (
            <p className="num text-xs text-accent2">Called it {view.streak} times running</p>
          )}
        </div>
      </div>
      <div
        role="radiogroup"
        aria-label="Strategy to back"
        className="grid grid-cols-2 gap-2 lg:grid-cols-4"
      >
        {view.strategies.map((st, i) => {
          const backed = view.backed === i;
          const shown = st.score * view.progress;
          return (
            <button
              key={st.id}
              type="button"
              role="radio"
              aria-checked={backed}
              disabled={running}
              data-testid={`strategy-${st.id}`}
              title={st.blurb}
              onClick={() =>
                act({ type: 'minigame', game: 'tournament', op: 'back', args: { index: i } })
              }
              className={`relative min-h-[56px] overflow-hidden rounded-theme border px-2 py-1.5 text-left ${
                backed ? 'border-accent2 bg-raised' : 'border-line bg-panel'
              }`}
            >
              <span
                aria-hidden="true"
                className="absolute inset-y-0 left-0 w-full origin-left bg-accent/15 transition-transform duration-100 ease-linear"
                style={{ transform: `scaleX(${shown / top})` }}
              />
              <span className="relative flex items-baseline justify-between gap-1">
                <span className={`num text-xs ${backed ? 'font-bold text-accent2' : 'text-ink'}`}>
                  {st.name}
                </span>
                <span className="num text-xs text-ink">{Math.round(shown)}</span>
              </span>
              <span className="relative block truncate text-[11px] text-dim">
                {backed ? 'Backed · ' : ''}
                {st.blurb}
              </span>
            </button>
          );
        })}
      </div>
      <button
        type="button"
        data-testid="tournament-run"
        aria-disabled={!view.canRun}
        onClick={() => act({ type: 'minigame', game: 'tournament', op: 'run' })}
        className={`min-h-[48px] rounded-theme border px-4 font-heading text-sm uppercase tracking-widest ${
          view.canRun
            ? 'border-accent bg-raised font-semibold text-accent shadow-glow'
            : 'border-line text-dim'
        }`}
      >
        {running ? 'Playing…' : (pack.text['tournament.run'] ?? 'Run')}
        <span className="num ml-2 normal-case tracking-normal">
          ({format(view.entry, 'int')} {nameOf(view.entryCurrency)})
        </span>
      </button>
    </div>
  );
}
