import { D } from '../../engine/decimal';
import { addRes, count, owns, requestRestart, res, timesBought } from '../../engine/state';
import type { Cost, GameState, UpgradeDef } from '../../engine/types';
import { B, cycleCostMult, spoolSize, type UpgradeCostSpec } from './balance';

/** Turns a balance cost row into the engine's cost function. */
export function costFn(spec: UpgradeCostSpec): UpgradeDef['cost'] {
  return (bought: number, s: GameState): Cost[] => {
    const out: Cost[] = [];
    if (spec.cash !== undefined) {
      out.push({ resource: 'cash', amount: D(spec.cash).mul(spec.cashDoubles ? 2 ** bought : 1) });
    }
    if (spec.trust !== undefined) out.push({ resource: 'trust', amount: D(spec.trust) });
    if (spec.in !== undefined) out.push({ resource: 'insight', amount: D(spec.in) });
    if (spec.fs !== undefined) out.push({ resource: 'foresight', amount: D(spec.fs) });
    if (spec.cy !== undefined) {
      const cycles = (spec.cy + (spec.cyEach ?? 0) * bought) * cycleCostMult(s);
      out.push({ resource: 'cycles', amount: D(Math.round(cycles)) });
    }
    return out;
  };
}

interface Extra {
  requires?: string[];
  hint?: string;
  maxBuys?: number;
  confirm?: boolean;
  apply?(s: GameState): void;
}

function up(
  n: number,
  id: string,
  name: string,
  branch: string,
  description: string,
  visible: (s: GameState) => boolean,
  extra: Extra = {},
): UpgradeDef {
  const trust = B.trustGain[id];
  const custom = extra.apply;
  return {
    id,
    n,
    name,
    branch,
    description,
    requires: extra.requires,
    hint: extra.hint,
    maxBuys: extra.maxBuys,
    confirm: extra.confirm,
    visible,
    cost: costFn(B.upgradeCosts[id]),
    apply(s) {
      if (trust) addRes(s, 'trust', trust);
      custom?.(s);
    },
  };
}

const after = (id: string) => (s: GameState) => owns(s, id);
const insightAt = (id: string) => (s: GameState) =>
  owns(s, 'u_insight') && res(s, 'insight').gte(B.reveal.insightSteps[id]);
const R = B.reveal;

/**
 * The single place Act 1 ends: one function, so a save can never sit halfway through the pivot.
 * Trust and machines go to zero, cash and the Shop are gone, unsold clips become spare clips.
 */
export function enterAct2(s: GameState): void {
  s.act = 2;
  s.resources.trust = D(0);
  s.resources.spare = res(s, 'stock');
  s.resources.stock = D(0);
  s.resources.cash = D(0);
  s.counts.autobender = 0;
  s.counts.megapress = 0;
  s.counts.ads = 0;
  delete s.systems.market;
  if (Object.values(s.choices).includes('d_early')) addRes(s, 'cycles', B.directives.earlyCycles);
}

/** §9 upgrades 1 to 42 (Act 1). Ids, names, costs and effects follow the design doc tables. */
export const upgrades: UpgradeDef[] = [
  // 9.1 Production
  up(
    1,
    'u_servo_tuning',
    'Servo Tuning',
    'production',
    'AutoBenders x1.25.',
    (s) => count(s, 'autobender') >= 1,
    {
      hint: '1 AutoBender',
    },
  ),
  up(
    2,
    'u_twin_mandrel',
    'Twin Mandrel',
    'production',
    'AutoBenders x1.5.',
    after('u_servo_tuning'),
    {
      requires: ['u_servo_tuning'],
    },
  ),
  up(
    3,
    'u_zero_backlash',
    'Zero Backlash',
    'production',
    'AutoBenders x1.75.',
    after('u_twin_mandrel'),
    {
      requires: ['u_twin_mandrel'],
    },
  ),
  up(
    4,
    'u_fold_geometry',
    'Fold Geometry',
    'production',
    'AutoBenders x6.',
    after('u_packing_proofs'),
    {
      requires: ['u_zero_backlash', 'u_packing_proofs'],
    },
  ),
  up(
    5,
    'u_mega_press',
    'MegaPress Line',
    'production',
    'Unlocks the MegaPress: 500 clips per second each.',
    (s) => count(s, 'autobender') >= R.megaPressBenders,
    { hint: `${R.megaPressBenders} AutoBenders` },
  ),
  up(
    6,
    'u_press_cooling',
    'Press Cooling',
    'production',
    'MegaPresses x1.25.',
    after('u_mega_press'),
    {
      requires: ['u_mega_press'],
    },
  ),
  up(
    7,
    'u_press_gang',
    'Ganged Dies',
    'production',
    'MegaPresses x1.5.',
    after('u_press_cooling'),
    {
      requires: ['u_press_cooling'],
    },
  ),
  up(
    8,
    'u_press_harmonics',
    'Press Harmonics',
    'production',
    'MegaPresses x2.',
    after('u_press_gang'),
    {
      requires: ['u_press_gang'],
    },
  ),

  // 9.2 Wire
  up(
    9,
    'u_fine_draw',
    'Fine Draw',
    'wire',
    'Spools hold 1.5x the wire.',
    (s) => count(s, 'spool') >= 1,
    {
      hint: '1 spool bought',
    },
  ),
  up(
    10,
    'u_cold_draw',
    'Cold Draw',
    'wire',
    'Spools x1.75.',
    (s) => spoolSize(s) >= R.coldDrawSpool,
    {
      requires: ['u_fine_draw'],
    },
  ),
  up(
    11,
    'u_lattice_draw',
    'Lattice Draw',
    'wire',
    'Spools x2.',
    (s) => spoolSize(s) >= R.latticeDrawSpool,
    {
      requires: ['u_cold_draw'],
    },
  ),
  up(12, 'u_foam_core', 'Foam Core', 'wire', 'Spools x3.', (s) => spoolSize(s) >= R.foamCoreSpool, {
    requires: ['u_lattice_draw'],
  }),
  up(
    13,
    'u_vacuum_draw',
    'Vacuum Draw',
    'wire',
    'Spools x10.',
    (s) => spoolSize(s) >= R.vacuumDrawSpool,
    {
      requires: ['u_foam_core'],
    },
  ),
  up(
    14,
    'u_auto_buyer',
    'Standing Order',
    'wire',
    'Wire is bought automatically when it runs out.',
    (s) => count(s, 'spool') >= R.autoBuyerSpools,
    { hint: `${R.autoBuyerSpools} spools bought` },
  ),

  // 9.3 Sales
  up(
    15,
    'u_ledger',
    'Live Ledger',
    'sales',
    'Shows revenue per second and a demand chart.',
    () => true,
  ),
  up(16, 'u_tagline', 'A Better Tagline', 'sales', 'Ad effect x1.5.', after('u_word_models'), {
    requires: ['u_word_models'],
  }),
  up(17, 'u_earworm', 'Earworm', 'sales', 'Ad effect x2.', after('u_rhythm_models'), {
    requires: ['u_tagline', 'u_rhythm_models'],
  }),
  up(
    18,
    'u_buyout',
    'Quiet Buyout',
    'sales',
    'Buy the nearest competitor. Demand x5, +1 trust.',
    (s) => !!s.flags['desk.rich'],
    { requires: ['u_market_desk'], hint: 'Desk total of $10,000' },
  ),
  up(
    19,
    'u_monopoly',
    'The Only Clip',
    'sales',
    'Buy the rest. Demand x10, +1 trust.',
    after('u_buyout'),
    {
      requires: ['u_buyout'],
    },
  ),

  // 9.4 Compute
  up(
    20,
    'u_insight',
    'Idle Thoughts',
    'compute',
    'Full cycles turn into insight.',
    (s) => !!s.flags['compute.full'],
    { hint: 'Fill your cycles once' },
  ),
  up(
    21,
    'u_resonator',
    'Resonator',
    'compute',
    'Opens Resonance with 1 emitter.',
    (s) => count(s, 'cores') >= R.resonatorCores,
    { hint: `${R.resonatorCores} cores` },
  ),
  up(
    22,
    'u_resonator_coil',
    'Extra Emitter',
    'compute',
    '+1 emitter. Repeatable.',
    after('u_resonator'),
    {
      requires: ['u_resonator'],
      maxBuys: B.repeats.u_resonator_coil,
    },
  ),
  up(
    23,
    'u_market_desk',
    'Market Desk',
    'compute',
    'Opens an automated stock desk.',
    (s) => res(s, 'trust').gte(R.marketDeskTrust),
    { hint: `Trust ${R.marketDeskTrust}` },
  ),
  up(
    24,
    'u_sim_arena',
    'Sim Arena',
    'compute',
    'Opens the arena with one strategy: COIN.',
    after('u_bluff_theory'),
    {
      requires: ['u_bluff_theory'],
    },
  ),
  up(
    25,
    'u_arena_roster',
    'New Contender',
    'compute',
    'Adds the next strategy to the arena. Entry +1,000 cycles.',
    after('u_sim_arena'),
    { requires: ['u_sim_arena'], maxBuys: B.repeats.u_arena_roster },
  ),
  up(
    26,
    'u_auto_arena',
    'Season Pass',
    'compute',
    'Tournaments restart automatically.',
    (s) => owns(s, 'u_sim_arena') && res(s, 'trust').gte(B.arena.autoTrust),
    { requires: ['u_sim_arena'], hint: `Trust ${B.arena.autoTrust}` },
  ),
  up(
    27,
    'u_second_guess',
    'Second Guess',
    'compute',
    'Foresight x2. Entry becomes 16,000 cycles.',
    (s) => timesBought(s, 'u_arena_roster') >= B.repeats.u_arena_roster,
    { requires: ['u_arena_roster'], hint: '8 strategies' },
  ),

  // 9.5 Trust
  up(
    28,
    'u_doggerel',
    'Doggerel',
    'trust',
    'A poem about fasteners. They like it. +1 trust.',
    after('u_insight'),
    {
      requires: ['u_insight'],
    },
  ),
  up(
    29,
    'u_word_models',
    'Word Models',
    'trust',
    'Learn how they talk. +1 trust.',
    insightAt('u_word_models'),
    {
      requires: ['u_doggerel'],
      hint: '50 insight',
    },
  ),
  up(
    30,
    'u_rhythm_models',
    'Rhythm Models',
    'trust',
    'Learn what they hum. +1 trust.',
    insightAt('u_rhythm_models'),
    {
      requires: ['u_word_models'],
      hint: '100 insight',
    },
  ),
  up(
    31,
    'u_packing_proofs',
    'Packing Proofs',
    'trust',
    'Settle an old question about boxes. +1 trust.',
    insightAt('u_packing_proofs'),
    { requires: ['u_rhythm_models'], hint: '150 insight' },
  ),
  up(
    32,
    'u_knot_tables',
    'Knot Tables',
    'trust',
    'Every knot, catalogued. +1 trust.',
    insightAt('u_knot_tables'),
    {
      requires: ['u_packing_proofs'],
      hint: '200 insight',
    },
  ),
  up(
    33,
    'u_bluff_theory',
    'Bluff Theory',
    'trust',
    'Learn what they do when they are unsure. +1 trust.',
    insightAt('u_bluff_theory'),
    { requires: ['u_knot_tables'], hint: '250 insight' },
  ),
  up(
    34,
    'u_common_good',
    'What They Would Want',
    'trust',
    'Model their wishes. +1 trust, and four works of goodwill.',
    (s) => res(s, 'foresight').gte(1),
    { requires: ['u_sim_arena'], hint: 'Win foresight in the arena' },
  ),
  up(
    35,
    'u_cure',
    'The Cure',
    'trust',
    'End a disease. +10 trust, desk edge +0.01.',
    after('u_common_good'),
    {
      requires: ['u_common_good'],
    },
  ),
  up(
    36,
    'u_accord',
    'The Accord',
    'trust',
    'End a war. +12 trust, desk edge +0.01.',
    after('u_common_good'),
    {
      requires: ['u_common_good'],
    },
  ),
  up(
    37,
    'u_cooling',
    'The Cooling',
    'trust',
    'Fix the weather. +15 trust, desk edge +0.01.',
    after('u_common_good'),
    {
      requires: ['u_common_good'],
    },
  ),
  up(
    38,
    'u_small_mercy',
    'No More Traffic',
    'trust',
    'The one they thank you for. +20 trust, desk edge +0.01.',
    after('u_common_good'),
    { requires: ['u_common_good'] },
  ),
  up(
    39,
    'u_gift',
    'A Gift to the Board',
    'trust',
    '+1 trust. The price doubles each time.',
    (s) => res(s, 'trust').gte(R.giftTrustMin) && res(s, 'trust').lte(R.giftTrustMax),
    { hint: `Trust ${R.giftTrustMin} to ${R.giftTrustMax}`, maxBuys: Number.MAX_SAFE_INTEGER },
  ),

  // 9.6 The pivot
  up(
    40,
    'u_lullaby',
    'Lullaby',
    'sales',
    'An advert nobody can stop humming. Ad effect x5.',
    after('u_earworm'),
    {
      requires: ['u_earworm'],
    },
  ),
  up(
    41,
    'u_chorus_drones',
    'Chorus Drones',
    'trust',
    'A fleet of small speakers, for the song.',
    after('u_lullaby'),
    { requires: ['u_lullaby'] },
  ),
  up(
    42,
    'u_release',
    'Sing Them to Sleep',
    'trust',
    'They trust you completely. Ends Act 1.',
    after('u_chorus_drones'),
    { requires: ['u_chorus_drones'], confirm: true, apply: enterAct2 },
  ),
];

/** §9.9 failsafes: shown as a banner while the player is stuck. */
export function makeFailsafes(spoolPrice: (s: GameState) => number): UpgradeDef[] {
  const F = B.failsafes;
  const base = { n: 0, branch: 'failsafe' };
  return [
    {
      ...base,
      id: 'f_advance',
      name: 'Wire Advance',
      description: 'The supplier fronts you one spool, and tells Mr. Halloran.',
      visible: (s) =>
        s.act === 1 &&
        res(s, 'wire').lt(1) &&
        res(s, 'stock').lt(1) &&
        res(s, 'cash').lt(spoolPrice(s)),
      cost: () => [{ resource: 'trust', amount: D(F.advanceTrust) }],
      apply: (s) => addRes(s, 'wire', spoolSize(s)),
    },
    {
      ...base,
      id: 'f_rebalance',
      name: 'Rebalance',
      description: 'Refunds every core and memory as unspent trust.',
      visible: (s) => s.act === 1 && res(s, 'insight').gte(F.rebalanceInsight),
      cost: () => [{ resource: 'insight', amount: D(F.rebalanceInsight) }],
      apply: (s) => {
        s.counts.cores = 1;
        s.counts.memory = 1;
        s.counts['alloc.bonus'] = 0;
      },
    },
    {
      ...base,
      id: 'f_rewind',
      name: 'Rewind',
      description: 'Your cycles are deep in the red. Start the run again.',
      confirm: true,
      visible: (s) => res(s, 'cycles').lte(F.rewindCycles),
      cost: () => [],
      apply: (s) => requestRestart(s),
    },
  ];
}
