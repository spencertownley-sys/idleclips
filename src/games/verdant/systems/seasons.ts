import { addStat, count, pushLog, res, setFlag, sys } from '../../../engine/state';
import type { GameState, SystemModule } from '../../../engine/types';
import type { PowerSlice } from '../../../engine/modules/power';
import { B, seasonAt, yearLength, type SeasonSlice } from '../balance';
import { DIAL } from './shareDial';

export const SEASONS = 'seasons';

export function seasonSlice(s: GameState): SeasonSlice {
  return sys<SeasonSlice>(s, SEASONS, () => ({
    t: 0,
    years: 0,
    allShare: true,
    allPlant: true,
    litWinter: true,
  }));
}

/**
 * §3.5 Seasons: a year of four seasons, 90 s each (two can lengthen with boons). Tracks completed
 * years and, for achievements, whether the dial or the light held steady for a whole span.
 */
export function seasons(): SystemModule {
  return {
    id: SEASONS,
    init(s) {
      seasonSlice(s);
    },
    step(s, dt, ctx) {
      const st = seasonSlice(s);
      const before = seasonAt(s).index;
      st.t += dt;
      const dial = (s.systems[DIAL] as { dial?: number } | undefined)?.dial ?? B.start.dial;
      if (s.act === 1) {
        if (dial < 100) st.allShare = false;
        if (dial > 0) st.allPlant = false;
      }
      if (s.act === 2 && before === 3) {
        const power = s.systems.power as PowerSlice | undefined;
        if (!power || power.performance < 1 || count(s, 'mirror') < 1) st.litWinter = false;
      }
      const year = yearLength(s);
      if (st.t >= year) {
        st.t -= year;
        st.years += 1;
        addStat(s, 'years', 1);
        if (s.act === 1 && st.allShare) setFlag(s, 'ach.giver');
        if (s.act === 1 && st.allPlant) setFlag(s, 'ach.planter');
        st.allShare = true;
        st.allPlant = true;
      }
      const after = seasonAt(s).index;
      if (after !== before) {
        if (after === 3) {
          setFlag(s, 'winter.seen');
          st.litWinter = true;
        }
        if (before === 3 && s.act === 2 && st.litWinter && res(s, 'warmth').gte(0)) {
          setFlag(s, 'ach.evergreen');
        }
        pushLog(s, ctx.bus, `${B.seasons.names[after]} begins`, 'info');
      }
    },
    snapshot(s, out) {
      const now = seasonAt(s);
      out.values['season.index'] = now.index;
      out.values['season.progress'] = now.progress;
      out.values['season.left'] = now.left;
      out.values['season.year'] = (s.systems[SEASONS] as SeasonSlice | undefined)?.years ?? 0;
      out.texts['season.name'] = B.seasons.names[now.index];
    },
  };
}
