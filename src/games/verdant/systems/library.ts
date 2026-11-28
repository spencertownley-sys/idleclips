import { addRes, count, pushLog, res, setFlag } from '../../../engine/state';
import type { GameState, SystemModule } from '../../../engine/types';
import { B, biodiversity, speciesCost } from '../balance';
import { SPECIES } from '../species';

export const LIBRARY = 'library';

export interface LibraryView {
  open: boolean;
  discovered: number;
  next: { name: string; cost: number; free: boolean } | null;
  canAfford: boolean;
  biodiversity: number;
}

function nextCost(s: GameState): { cost: number; free: boolean } {
  const index = count(s, 'species');
  const free = (s.flags['library.free'] ?? false) && !s.flags['library.freeUsed'];
  return { cost: free ? 0 : speciesCost(s, index), free };
}

/** §4.4 Species Library: discover the next species with dreams; each adds biodiversity. */
export function library(): SystemModule {
  return {
    id: LIBRARY,
    init() {},
    step() {},
    handle(s, action, ctx) {
      if (action.type !== 'buy' || action.id !== 'species') return undefined;
      if (!s.upgrades.v_library) return { ok: false, reason: 'locked' };
      const index = count(s, 'species');
      if (index >= SPECIES.length) return { ok: false, reason: 'maxed' };
      const { cost, free } = nextCost(s);
      if (res(s, 'dreams').lt(cost)) return { ok: false, reason: 'cannot_afford' };
      addRes(s, 'dreams', -cost);
      if (free) setFlag(s, 'library.freeUsed');
      s.counts.species = index + 1;
      const shelfDone = (index + 1) % B.library.shelfSize === 0;
      pushLog(
        s,
        ctx.bus,
        `${SPECIES[index].name} added to the library${shelfDone ? ': shelf complete' : ''}`,
        'good',
      );
      ctx.bus.emit('bought', { id: 'species', amount: 1 });
      return { ok: true };
    },
    snapshot(s, out) {
      const index = count(s, 'species');
      const next = index < SPECIES.length ? { name: SPECIES[index].name, ...nextCost(s) } : null;
      const view: LibraryView = {
        open: !!s.upgrades.v_library,
        discovered: index,
        next,
        canAfford: !!next && res(s, 'dreams').gte(next.cost),
        biodiversity: biodiversity(s),
      };
      out.minigames.library = view;
      out.values.biodiversity = view.biodiversity;
      out.values.species = index;
    },
  };
}
