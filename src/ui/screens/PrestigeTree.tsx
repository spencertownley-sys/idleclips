import { useState } from 'react';
import { buyPerk } from '../../engine/modules/prestige';
import { browserStorage, readMeta, writeMeta } from '../../engine/save/storage';
import type { PrestigeDef } from '../../engine/types';

/**
 * The permanent prestige tree on a launcher card. Perks bought here apply from the next run.
 * Reads and writes MetaState directly, since no engine runs on the launcher.
 */
export function PrestigeTree({ packId, def }: { packId: string; def: PrestigeDef }) {
  const [meta, setMeta] = useState(() => readMeta(browserStorage()));
  const entry = meta.prestige[packId] ?? { currency: 0, perks: {} };
  const runs = meta.runsFinished[packId] ?? 0;
  if (runs === 0 && entry.currency === 0) return null;
  return (
    <details className="mt-3 rounded-theme border border-line" data-testid={`prestige-${packId}`}>
      <summary className="flex min-h-[44px] cursor-pointer items-center justify-between px-3 text-sm">
        <span className="font-heading font-semibold text-ink">{def.currencyName}</span>
        <span className="num font-bold text-accent">{entry.currency} to spend</span>
      </summary>
      <ul className="flex flex-col gap-2 border-t border-line p-3">
        {def.perks.map((perk) => {
          const level = entry.perks[perk.id] ?? 0;
          const maxed = level >= perk.maxLevel;
          const affordable = !maxed && entry.currency >= perk.cost;
          return (
            <li key={perk.id} className="flex items-center gap-3">
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-ink">
                  {perk.name}
                  {perk.maxLevel > 1 && (
                    <span className="num ml-1 text-xs text-dim">
                      {level}/{perk.maxLevel}
                    </span>
                  )}
                </span>
                <span className="block text-xs text-dim">{perk.description}</span>
              </span>
              <button
                type="button"
                disabled={!affordable}
                data-testid={`perk-${perk.id}`}
                onClick={() => {
                  const next = readMeta(browserStorage());
                  if (buyPerk(next, packId, def, perk.id).ok) {
                    writeMeta(browserStorage(), next);
                    setMeta(next);
                  }
                }}
                className="num min-h-[40px] min-w-[64px] rounded-theme border border-accent px-2 text-sm font-bold text-accent disabled:border-line disabled:font-normal disabled:text-dim disabled:opacity-50"
              >
                {maxed ? 'Owned' : `${perk.cost}`}
              </button>
            </li>
          );
        })}
      </ul>
    </details>
  );
}
