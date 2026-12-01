import { Btn } from '../../ui/classic/ClassicWidgets';
import { act } from '../../ui/store';
import { useSnap } from '../../ui/hooks';
import { SPECIES } from './species';
import type { LibraryView } from './systems/library';

const SEASON_COLORS = ['#7FA83A', '#E8A93A', '#C2582E', '#9FB3B8'];
const SEASON_NAMES = ['Spring', 'Summer', 'Autumn', 'Winter'];

/** The season ring in the top bar: four arcs, a hand at the current point in the year. */
export function SeasonRing() {
  const index = useSnap((s) => s.values['season.index'] ?? 0);
  const progress = useSnap((s) => s.values['season.progress'] ?? 0);
  const left = useSnap((s) => Math.ceil(s.values['season.left'] ?? 0));
  const name = SEASON_NAMES[index] ?? 'Spring';
  const r = 13;
  const arc = (i: number) => {
    const a0 = (i / 4) * Math.PI * 2 - Math.PI / 2 + 0.08;
    const a1 = ((i + 1) / 4) * Math.PI * 2 - Math.PI / 2 - 0.08;
    return `M ${16 + r * Math.cos(a0)} ${16 + r * Math.sin(a0)} A ${r} ${r} 0 0 1 ${16 + r * Math.cos(a1)} ${16 + r * Math.sin(a1)}`;
  };
  const hand = ((index + progress) / 4) * Math.PI * 2 - Math.PI / 2;
  return (
    <div
      className="flex items-center gap-2"
      role="img"
      aria-label={`${name}, ${left} seconds left`}
      data-testid="season-ring"
    >
      <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
        {SEASON_COLORS.map((c, i) => (
          <path
            key={c}
            d={arc(i)}
            stroke={c}
            strokeWidth={i === index ? 5 : 3}
            fill="none"
            strokeLinecap="round"
          />
        ))}
        <line
          x1="16"
          y1="16"
          x2={16 + 9 * Math.cos(hand)}
          y2={16 + 9 * Math.sin(hand)}
          stroke="var(--ink)"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
      <span className="hidden text-xs text-dim sm:inline">
        {name} · {left}s
      </span>
    </div>
  );
}

/** The Species Library: 24 seed-packet cards in four shelves, the next one for sale. */
export function LibraryGrid() {
  const view = useSnap((s) => s.minigames.library as LibraryView | undefined);
  if (!view) return null;
  const shelves = ['Pioneers', 'Grasses', 'Trees', 'Flowers'] as const;
  return (
    <div className="flex flex-col gap-3" data-testid="library">
      {view.next && (
        <button
          type="button"
          disabled={!view.canAfford}
          onClick={() => act({ type: 'buy', id: 'species', amount: 1 })}
          data-testid="buy-species"
          className="min-h-[44px] rounded-theme border border-accent px-3 py-2 text-left text-sm font-semibold text-ink disabled:border-line disabled:text-dim"
        >
          Discover {view.next.name} ·{' '}
          {view.next.free ? 'a gift' : `${view.next.cost.toLocaleString('en-US')} dreams`}
        </button>
      )}
      {shelves.map((shelf) => (
        <section key={shelf}>
          <h4 className="mb-1 text-xs font-semibold uppercase tracking-wider text-dim">{shelf}</h4>
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {SPECIES.map((sp, i) => ({ sp, i }))
              .filter(({ sp }) => sp.shelf === shelf)
              .map(({ sp, i }) => {
                const found = i < view.discovered;
                return (
                  <li key={sp.id} className="flex flex-col items-center gap-1">
                    <div className="aspect-[4/5] w-full overflow-hidden rounded-theme border border-line bg-bg">
                      {found ? (
                        <img
                          src={sp.art}
                          alt={`${sp.name}: ${sp.note}`}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-2xl text-line">
                          ?
                        </div>
                      )}
                    </div>
                    <span className={`text-center text-xs ${found ? 'text-ink' : 'text-dim'}`}>
                      {found ? sp.name : '·  ·  ·'}
                    </span>
                  </li>
                );
              })}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** Classic view: the season as text. */
export function SeasonText() {
  const index = useSnap((s) => s.values['season.index'] ?? 0);
  const left = useSnap((s) => Math.ceil(s.values['season.left'] ?? 0));
  const year = useSnap((s) => s.values['season.year'] ?? 0);
  return (
    <span data-testid="season-text">
      {SEASON_NAMES[index] ?? 'Spring'}, {left}s left, year {year + 1}
    </span>
  );
}

/** Classic view: the Species Library as a text list. */
export function LibraryText() {
  const view = useSnap((s) => s.minigames.library as LibraryView | undefined);
  if (!view) return null;
  const shelves = ['Pioneers', 'Grasses', 'Trees', 'Flowers'] as const;
  return (
    <div className="cl-block" data-testid="library">
      {view.next && (
        <div className="cl-line">
          <Btn
            onClick={() => act({ type: 'buy', id: 'species', amount: 1 })}
            disabled={!view.canAfford}
            testId="buy-species"
          >
            Discover {view.next.name}
          </Btn>{' '}
          <span className="cl-dim">
            ({view.next.free ? 'a gift' : `${view.next.cost.toLocaleString('en-US')} dreams`})
          </span>
        </div>
      )}
      {shelves.map((shelf) => {
        const found = SPECIES.filter((sp, i) => sp.shelf === shelf && i < view.discovered);
        return (
          <div key={shelf} className="cl-line">
            {shelf}: {found.length ? found.map((sp) => sp.name).join(', ') : '-'}{' '}
            <span className="cl-dim">({found.length}/6)</span>
          </div>
        );
      })}
    </div>
  );
}
