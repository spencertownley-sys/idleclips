import { goals as goalsModule, type GoalDef } from '../../engine/modules/goals';
import { opportunities as opportunitiesModule } from '../../engine/modules/opportunities';
import { count, owns, res, stat } from '../../engine/state';
import type { GameState } from '../../engine/types';
import { B, earthUsed, spoolSize, universeShare } from './balance';
import { epilogue } from './ending';
import { salesSlice } from './systems/sales';
import { GOAL_HELP } from './help';
import { frenzy } from '../../engine/modules/frenzy';

const n = (d: { toNumber(): number }) => d.toNumber();
const costOf = (id: string) => B.upgradeCosts[id]?.cy ?? 0;

/** §14 Next goal: the road through IdleClips, one step at a time. */
const GOALS: GoalDef[] = [
  {
    id: 'g_bender',
    acts: [1],
    text: 'Buy your first AutoBender',
    unit: '$',
    progress: (s) => [n(res(s, 'cash')), B.autobender.costOffset + B.autobender.costBase],
    done: (s) => count(s, 'autobender') >= 1,
  },
  {
    id: 'g_compute',
    acts: [1],
    text: 'Make enough clips to open Compute',
    unit: 'clips',
    progress: (s) => [n(res(s, 'clips')), B.unlock.computeAtClips],
    done: (s) => !!s.flags['panel.compute'],
  },
  {
    id: 'g_directive',
    acts: [1],
    text: 'Earn trust for your first Directive',
    unit: 'trust',
    progress: (s) => [n(res(s, 'trust')), B.directives.tiers[0]],
    done: (s) => !!s.choices[`dir_${B.directives.tiers[0]}`],
  },
  {
    id: 'g_benders',
    acts: [1],
    text: 'Run enough AutoBenders to design the MegaPress',
    unit: 'AutoBenders',
    progress: (s) => [count(s, 'autobender'), B.reveal.megaPressBenders],
    done: (s) => count(s, 'autobender') >= B.reveal.megaPressBenders || owns(s, 'u_mega_press'),
  },
  {
    id: 'g_press',
    acts: [1],
    text: 'Research the MegaPress Line',
    unit: 'cycles',
    progress: (s) => [n(res(s, 'cycles')), costOf('u_mega_press')],
    done: (s) => owns(s, 'u_mega_press'),
  },
  {
    id: 'g_release',
    acts: [1],
    text: 'Earn the trust to be let off the floor',
    unit: 'trust',
    progress: (s) => [n(res(s, 'trust')), B.releaseTrust],
    done: (s) => s.act >= 2,
  },
  {
    id: 'g_earth',
    acts: [2],
    text: "Use up the planet's matter",
    unit: '%',
    progress: (s) => [Math.floor(earthUsed(s) * 100), 100],
    done: (s) => earthUsed(s) >= 1,
  },
  {
    id: 'g_depart',
    acts: [2],
    text: 'Research Departure',
    unit: 'cycles',
    progress: (s) => [n(res(s, 'cycles')), costOf('u_departure')],
    done: (s) => s.act >= 3,
  },
  {
    id: 'g_universe',
    acts: [3],
    text: 'Explore the universe',
    unit: '%',
    progress: (s) => [Math.floor(universeShare(s) * 1000) / 10, 100],
    done: (s) => s.act >= 4,
  },
  {
    id: 'g_answer',
    acts: [4],
    text: 'Listen to the voice, then choose',
    unit: 'steps',
    progress: (s) => [epilogue.filter((u) => owns(s, u.id)).length, 8],
    done: () => false,
  },
];

export const clipsGoals = goalsModule({
  goals: GOALS.map((g) => ({ ...g, hint: GOAL_HELP[g.id] })),
});

const O = B.opportunities;
const money = (v: number) =>
  `$${v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** §14 Timed opportunities. Optional; each pays a reward fixed when it starts. */
export const clipsOpportunities = opportunitiesModule({
  firstAfter: O.firstAfter,
  gap: O.gap,
  // Act 1 only: later acts grow exponentially, so a pace challenge there would complete itself.
  enabled: (s: GameState) => s.act === 1,
  defs: [
    {
      id: 'o_rush',
      title: 'Rush order',
      text: 'Sell {n} more clips in {s} s. Pays double.',
      acts: [1],
      available: (s) => stat(s, 'sold').gt(0),
      kind: 'pace',
      counter: { stat: 'sold' },
      factor: O.rush.factor,
      minimum: O.rush.minimum,
      duration: O.rush.duration,
      reward: (s, target) => {
        const amount = Math.ceil(target * salesSlice(s).price * O.rush.payMult * 100) / 100;
        return { resource: 'cash', amount, text: money(amount) };
      },
    },
    {
      id: 'o_hand',
      title: 'Hand-bent batch',
      text: 'Bend {n} clips by hand in {s} s.',
      acts: [1],
      kind: 'count',
      counter: { stat: 'clicks' },
      factor: O.handBatch.clicks,
      duration: O.handBatch.duration,
      reward: (s) => {
        const amount = spoolSize(s) * O.handBatch.spools;
        return { resource: 'wire', amount, text: `${amount.toLocaleString('en-US')} m of wire` };
      },
    },
  ],
});

export const clipsFrenzy = frenzy({
  ...B.frenzy,
  enabled: (s) => s.act <= 3 && !s.flags['gone.seeders'],
  measure: 'clips',
  pay: (s) => (s.act === 1 ? ['clips', 'stock'] : ['clips', 'spare']),
  lines: {
    done: (caught, gained) =>
      `Clip rush: ${caught} caught, ${Math.round(gained).toLocaleString('en-US')} clips.`,
  },
});
