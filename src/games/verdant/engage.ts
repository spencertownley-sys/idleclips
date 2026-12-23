import { goals as goalsModule, type GoalDef } from '../../engine/modules/goals';
import { opportunities as opportunitiesModule } from '../../engine/modules/opportunities';
import { count, owns, res } from '../../engine/state';
import type { GameState } from '../../engine/types';
import {
  B,
  biomesRestored,
  capacityPerRing,
  reachShare,
  runSize,
  suppliesPerShared,
} from './balance';
import { epilogue } from './ending';
import { GOAL_HELP } from './help';

const n = (d: { toNumber(): number }) => d.toNumber();
const sapCost = (id: string) => B.upgradeCosts[id]?.sap ?? 0;

/** §14 Next goal: the road through Verdant Protocol, one step at a time. */
const GOALS: GoalDef[] = [
  {
    id: 'g_rack',
    acts: [1],
    text: 'Build your first Grow Rack',
    unit: 'supplies',
    progress: (s) => [n(res(s, 'supplies')), B.rack.costOffset + B.rack.costBase],
    done: (s) => count(s, 'rack') >= 1,
  },
  {
    id: 'g_mind',
    acts: [1],
    text: 'Grow enough sprouts to wake the Mind',
    unit: 'sprouts',
    progress: (s) => [n(res(s, 'sprouts')), B.unlock.mindAtSprouts],
    done: (s) => !!s.flags['panel.mind'],
  },
  {
    id: 'g_dreaming',
    acts: [1],
    text: 'Fill your sap, then research Dreaming',
    unit: 'sap',
    progress: (s) => [n(res(s, 'sap')), count(s, 'rings') * capacityPerRing(s)],
    done: (s) => owns(s, 'v_dreaming'),
  },
  {
    id: 'g_library',
    acts: [1],
    text: 'Dream enough to open the Species Library',
    unit: 'dreams',
    progress: (s) => [n(res(s, 'dreams')), B.upgradeCosts.v_library?.dr ?? 100],
    done: (s) => owns(s, 'v_library'),
  },
  {
    id: 'g_doors',
    acts: [1],
    text: 'Earn the goodwill to open the doors',
    unit: 'goodwill',
    progress: (s) => [n(res(s, 'goodwill')), B.reveal.openDoors],
    done: (s) => s.act >= 2,
  },
  {
    id: 'g_biomes',
    acts: [2],
    text: 'Thaw the planet, one biome at a time',
    unit: 'biomes',
    progress: (s) => [biomesRestored(s), B.thaw.biomes],
    done: (s) => biomesRestored(s) >= B.thaw.biomes,
  },
  {
    id: 'g_sowing',
    acts: [2],
    text: 'Research The Sowing',
    unit: 'sap',
    progress: (s) => [n(res(s, 'sap')), sapCost('v_the_sowing')],
    done: (s) => s.act >= 3,
  },
  {
    id: 'g_sky',
    acts: [3],
    text: 'Bring every world in reach to life',
    unit: '%',
    progress: (s) => [Math.floor(reachShare(s) * 1000) / 10, 100],
    done: (s) => s.act >= 4,
  },
  {
    id: 'g_answer',
    acts: [4],
    text: 'Hear the Wild Worlds out, then choose',
    unit: 'steps',
    progress: (s) => [epilogue.filter((u) => owns(s, u.id)).length, 8],
    done: () => false,
  },
];

export const verdantGoals = goalsModule({
  goals: GOALS.map((g) => ({ ...g, hint: GOAL_HELP[g.id] })),
});

const O = B.opportunities;

/** §14 Timed opportunities. Optional; each pays a reward fixed when it starts. */
export const verdantOpportunities = opportunitiesModule({
  firstAfter: O.firstAfter,
  gap: O.gap,
  // Act 1 only: later acts grow exponentially, so a pace challenge there would complete itself.
  enabled: (s: GameState) => s.act === 1,
  defs: [
    {
      id: 'o_harvest',
      title: 'Harvest call',
      text: 'Grow {n} more sprouts in {s} s. The valley pays in supplies.',
      acts: [1],
      available: (s) => count(s, 'rack') >= 1,
      kind: 'pace',
      counter: { resource: 'sprouts' },
      factor: O.harvest.factor,
      minimum: O.harvest.minimum,
      duration: O.harvest.duration,
      reward: (s, target) => {
        const amount = Math.ceil(target * suppliesPerShared(s) * O.harvest.payMult);
        return { resource: 'supplies', amount, text: `${amount.toLocaleString('en-US')} supplies` };
      },
    },
    {
      id: 'o_hand',
      title: 'Hand sowing',
      text: 'Germinate {n} sprouts by hand in {s} s.',
      acts: [1],
      kind: 'count',
      counter: { stat: 'clicks' },
      factor: O.handSowing.clicks,
      duration: O.handSowing.duration,
      reward: (s) => {
        const amount = runSize(s) * O.handSowing.runs;
        return { resource: 'water', amount, text: `${amount.toLocaleString('en-US')} L of water` };
      },
    },
  ],
});
