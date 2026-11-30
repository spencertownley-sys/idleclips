import type { BattlesSlice } from '../../engine/modules/battles';
import type { ResonanceSlice } from '../../engine/modules/resonance';
import type { TournamentSlice } from '../../engine/modules/tournament';
import { count, owns, res, stat, sysOf } from '../../engine/state';
import type { AchievementDef, GameState } from '../../engine/types';
import { B } from './balance';
import { boons } from './boons';
import { SPECIES } from './species';

const A = B.achievements;
const sprouts = (s: GameState) => res(s, 'sprouts');
const a = (
  id: string,
  name: string,
  description: string,
  check: AchievementDef['check'],
  hidden = false,
): AchievementDef => ({
  id,
  name,
  description,
  check,
  hidden,
});

/** §11: all 28 achievements, in doc order. */
export const achievements: AchievementDef[] = [
  a('va_first', 'Something Green', 'Grow 1 sprout.', (s) => sprouts(s).gte(1)),
  a('va_thousand', 'A Bed', 'Grow 1,000 sprouts.', (s) => sprouts(s).gte(A.thousand)),
  a('va_million', 'A Field', 'Grow 1,000,000 sprouts.', (s) => sprouts(s).gte(A.million)),
  a('va_trillion', 'A Forest', 'Grow a trillion sprouts.', (s) => sprouts(s).gte(A.trillion)),
  a('va_planet', 'A World', 'Restore the planet.', (s) => s.act >= 3),
  a('va_all', 'Every Sky', 'Finish Act 3.', (s) => s.act >= 4),
  a(
    'va_racks',
    'Many Hands',
    `Own ${A.manyHands} Grow Racks.`,
    (s) => count(s, 'rack') >= A.manyHands,
  ),
  a('va_tower', 'Vertical', 'Own 1 Hydro Tower.', (s) => count(s, 'tower') >= 1),
  a(
    'va_giver',
    'Open Hand',
    'Keep the dial at 100% for a full year.',
    (s) => !!s.flags['ach.giver'],
  ),
  a(
    'va_planter',
    'Long View',
    'Keep the dial at 0% for a full year.',
    (s) => !!s.flags['ach.planter'],
  ),
  a('va_year', 'Four Seasons', 'Complete one year.', (s) => stat(s, 'years').gte(1)),
  a('va_decade', 'Ten Winters', `Complete ${A.decade} years.`, (s) =>
    stat(s, 'years').gte(A.decade),
  ),
  a(
    'va_dry',
    'Drought',
    'Hit 0 water with 0 supplies.',
    (s) => s.act === 1 && res(s, 'water').lte(0) && res(s, 'supplies').lt(0.01),
    true,
  ),
  a(
    'va_shelf',
    'First Shelf',
    'Complete one library shelf.',
    (s) => count(s, 'species') >= B.library.shelfSize,
  ),
  a(
    'va_library',
    'Full Catalogue',
    'Discover all 24 species.',
    (s) => count(s, 'species') >= SPECIES.length,
  ),
  a(
    'va_forecast',
    'Weather Eye',
    `Back the best model ${A.forecastStreak} times in a row.`,
    (s) => (sysOf<TournamentSlice>(s, 'tournament')?.streak ?? 0) >= A.forecastStreak,
  ),
  a(
    'va_noon',
    'High Noon',
    `Gain ${A.phaseSap.toLocaleString('en-US')} sap from one catch.`,
    (s) => (sysOf<ResonanceSlice>(s, 'resonance')?.best ?? 0) >= A.phaseSap,
  ),
  a(
    'va_eclipse',
    'Eclipse',
    `Lose ${A.phaseSap.toLocaleString('en-US')} sap from one catch.`,
    (s) => (sysOf<ResonanceSlice>(s, 'resonance')?.worst ?? 0) <= -A.phaseSap,
    true,
  ),
  a('va_trusted', 'One of Us', 'Reach 100 goodwill.', (s) => res(s, 'goodwill').gte(A.trusted)),
  a('va_doors', 'Doors Open', 'Finish Act 1.', (s) => s.act >= 2),
  a(
    'va_noon_year',
    'Evergreen',
    'Hold 100% light through a winter.',
    (s) => !!s.flags['ach.evergreen'],
  ),
  a('va_spores', 'Listening', `Receive ${A.spores} spores.`, (s) =>
    stat(s, 'spores.received').gte(A.spores),
  ),
  a('va_boons', 'Twelve Choices', 'Choose all 12 boons.', (s) =>
    boons.every((p) => !!s.choices[p.id]),
  ),
  a(
    'va_hold',
    'Held',
    'Hold a Blight front.',
    (s) => (sysOf<BattlesSlice>(s, 'battles')?.wins ?? 0) >= 1,
  ),
  a('va_wild', 'Not Mine', '1e9 Wild Worlds.', (s) => res(s, 'wild').gte(A.wild)),
  a('va_tend', 'Still Here', 'Finish with Keep Tending.', (s) => !!s.flags['end.tend']),
  a('va_wild_end', 'Let Go', 'Finish with Let It Grow Wild.', (s) => !!s.flags['end.wild']),
  a(
    'va_no_festival',
    'Earned',
    'Reach 100 goodwill without a Harvest Festival.',
    (s) => res(s, 'goodwill').gte(A.trusted) && !owns(s, 'v_festival'),
    true,
  ),
];
