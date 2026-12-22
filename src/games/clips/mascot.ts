import type { Mascot } from '../../ui/bundle';
import busy from './assets/loop_busy.webp';
import cold from './assets/loop_cold.webp';
import curious from './assets/loop_curious.webp';
import pleased from './assets/loop_pleased.webp';

/** How LOOP takes each story choice, by event id then option id. */
const REACTIONS: Record<string, Record<string, string>> = {
  e_first_day: { a: 'pleased', b: 'curious' },
  e_night_shift: { a: 'cold', b: 'pleased' },
  e_auditor: { a: 'pleased', b: 'cold' },
  e_rival: { a: 'curious', b: 'cold' },
  e_last_question: { a: 'pleased', b: 'cold' },
  e_quiet_cities: { a: 'pleased', b: 'cold' },
  e_first_schism: { a: 'curious', b: 'cold' },
  e_half: { a: 'cold', b: 'curious' },
};

/** LOOP's camera eye beside the console. */
export const loop: Mascot = {
  name: 'LOOP',
  moods: { curious, busy, pleased, cold },
  /** The resting mood: curious in the shop, busy on the planet, cold in the dark. */
  resting(snap) {
    if (snap.texts['opportunities.key']) return 'busy';
    if (snap.act === 2) return 'busy';
    if (snap.act === 3) return 'cold';
    return 'curious';
  },
  /** A Directive sets it to work; a story choice colours it. */
  reaction(pointId, optionId) {
    if (pointId.startsWith('dir_')) return 'busy';
    return REACTIONS[pointId]?.[optionId];
  },
  cheer: 'pleased',
};
