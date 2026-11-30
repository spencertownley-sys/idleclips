import { count, owns, res, stat, sysOf } from '../../engine/state';
import type { AchievementDef, GameState } from '../../engine/types';
import type { BattlesSlice } from '../../engine/modules/battles';
import type { ResonanceSlice } from '../../engine/modules/resonance';
import type { TournamentSlice } from '../../engine/modules/tournament';
import { B } from './balance';

const A = B.achievements;
const clips = (s: GameState) => res(s, 'clips');

const a = (
  id: string,
  name: string,
  description: string,
  check: AchievementDef['check'],
  hidden = false,
): AchievementDef => ({ id, name, description, check, hidden });

/** §11: all 32 achievements, in doc order. */
export const achievements: AchievementDef[] = [
  a('a_first_clip', 'It Bends', 'Make 1 clip.', (s) => clips(s).gte(1)),
  a('a_thousand', 'Box of a Thousand', 'Make 1,000 clips.', (s) => clips(s).gte(A.thousand)),
  a('a_million', 'Pallet', 'Make 1,000,000 clips.', (s) => clips(s).gte(A.million)),
  a('a_trillion', 'Warehouse', 'Make a trillion clips.', (s) => clips(s).gte(A.trillion)),
  a('a_octillion', "A Planet's Worth", 'Make 1e27 clips.', (s) => clips(s).gte(A.octillion)),
  a('a_all', 'All of It', 'Convert the universe.', (s) => s.act >= 4),
  a(
    'a_hands_off',
    'Hands Off',
    `Own ${A.handsOffBenders} AutoBenders.`,
    (s) => count(s, 'autobender') >= A.handsOffBenders,
  ),
  a('a_press', 'Heavy Industry', 'Own 1 MegaPress.', (s) => count(s, 'megapress') >= 1),
  a('a_penny', 'Race to the Bottom', 'Sell at $0.01.', (s) => !!s.flags['ach.penny']),
  a('a_luxury', 'Artisanal', 'Sell a clip at $1.00 or more.', (s) => !!s.flags['ach.luxury']),
  a(
    'a_dry',
    'Out of Wire',
    'Hit 0 wire with 0 cash.',
    (s) => s.act === 1 && res(s, 'wire').lte(0) && res(s, 'cash').lt(0.01),
  ),
  a('a_full_head', 'Full Head', `Hold ${A.fullHeadCycles.toLocaleString('en-US')} cycles.`, (s) =>
    res(s, 'cycles').gte(A.fullHeadCycles),
  ),
  a('a_poet', 'Poet', 'Own Doggerel.', (s) => owns(s, 'u_doggerel')),
  a('a_trader', 'Day Trader', 'Withdraw $1,000,000 from the desk.', (s) =>
    stat(s, 'desk.withdrawn').gte(A.traderWithdrawn),
  ),
  a('a_bust', 'Bad Day', 'Lose 50% of a deposit.', (s) => !!s.flags['ach.bust'], true),
  a(
    'a_champion',
    'Called It',
    `Back the arena winner ${A.championStreak} times in a row.`,
    (s) => (sysOf<TournamentSlice>(s, 'tournament')?.streak ?? 0) >= A.championStreak,
  ),
  a(
    'a_in_phase',
    'In Phase',
    `Gain ${A.phaseCycles.toLocaleString('en-US')} cycles from one pulse.`,
    (s) => (sysOf<ResonanceSlice>(s, 'resonance')?.best ?? 0) >= A.phaseCycles,
  ),
  a(
    'a_out_of_phase',
    'Out of Phase',
    `Lose ${A.phaseCycles.toLocaleString('en-US')} cycles from one pulse.`,
    (s) => (sysOf<ResonanceSlice>(s, 'resonance')?.worst ?? 0) <= -A.phaseCycles,
    true,
  ),
  a('a_trusted', 'Trusted', 'Reach 100 trust.', (s) => res(s, 'trust').gte(A.trusted)),
  a(
    'a_philanthropist',
    'For Their Own Good',
    'Own The Cure, The Accord, The Cooling and No More Traffic.',
    (s) => ['u_cure', 'u_accord', 'u_cooling', 'u_small_mercy'].every((id) => owns(s, id)),
  ),
  a('a_lights_out', 'Lullaby', 'Finish Act 1.', (s) => s.act >= 2),
  a('a_full_power', 'Full Power', 'Hold 100% performance for 5 minutes.', (s) =>
    stat(s, 'power.full').gte(B.planet.fullPowerSeconds),
  ),
  a(
    'a_brownout',
    'Brownout',
    'Drop below 10% performance.',
    (s) => !!s.flags['ach.brownout'],
    true,
  ),
  a('a_hive_mind', 'Thoughtful', `Receive ${A.hiveGifts} Hive gifts.`, (s) =>
    stat(s, 'gifts.received').gte(A.hiveGifts),
  ),
  a('a_tangled', 'Herding Drones', 'Let the Hive tangle.', (s) => !!s.flags['ach.tangled'], true),
  a('a_leave', 'Escape Velocity', 'Finish Act 2.', (s) => s.act >= 3),
  a(
    'a_first_win',
    'First Blood',
    'Win a battle.',
    (s) => (sysOf<BattlesSlice>(s, 'battles')?.wins ?? 0) >= 1,
  ),
  a(
    'a_streak',
    'Unbroken',
    `Win ${A.streak} battles in a row.`,
    (s) => (sysOf<BattlesSlice>(s, 'battles')?.bestStreak ?? 0) >= A.streak,
  ),
  a('a_schism', 'Family Trouble', '1e9 Unbent alive at once.', (s) =>
    res(s, 'unbent').gte(A.schismUnbent),
  ),
  a('a_go', 'Next Door', 'Finish with Go.', (s) => !!s.flags['end.go']),
  a('a_stay', 'Last Clip', 'Finish with Stay.', (s) => !!s.flags['end.stay']),
  a(
    'a_no_gift',
    'Clean Hands',
    'Reach 100 trust without A Gift to the Board.',
    (s) => res(s, 'trust').gte(A.trusted) && !owns(s, 'u_gift'),
    true,
  ),
];
