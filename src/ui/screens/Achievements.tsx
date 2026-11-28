import { LockIcon, TrophyIcon } from '../components/icons';
import { useBundle, useSnap } from '../hooks';
import { setOverlay } from '../store';
import { Sheet } from './Sheet';

/** Grid of medallions, earned first. Hidden ones show "???" and a lock until earned. */
export function Achievements() {
  const { pack } = useBundle();
  const key = useSnap((s) => Object.keys(s.achievements).sort().join(','));
  const earned = new Set(key ? key.split(',') : []);
  const sorted = [...pack.achievements].sort(
    (a, b) => Number(earned.has(b.id)) - Number(earned.has(a.id)),
  );
  return (
    <Sheet title="Achievements" onClose={() => setOverlay(null)} testId="achievements">
      <p className="num mb-3 text-sm text-dim" data-testid="achievement-count">
        {earned.size} of {pack.achievements.length}
      </p>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
        {sorted.map((a) => {
          const has = earned.has(a.id);
          const secret = a.hidden && !has;
          return (
            <li
              key={a.id}
              className={`flex flex-col items-center gap-2 rounded-theme border p-3 text-center ${
                has ? 'border-accent2 bg-raised' : 'border-line bg-panel opacity-70'
              }`}
            >
              <span
                className={`flex h-12 w-12 items-center justify-center rounded-full border-2 ${
                  has ? 'border-accent2 text-accent2' : 'border-line text-dim'
                }`}
              >
                {has ? <TrophyIcon size={24} /> : <LockIcon size={22} />}
              </span>
              <span className={`text-sm ${has ? 'font-bold text-ink' : 'text-ink'}`}>
                {secret ? '???' : a.name}
              </span>
              <span className="text-xs text-dim">{secret ? 'Hidden' : a.description}</span>
              <span className="sr-only">{has ? 'Earned' : 'Not earned'}</span>
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}
